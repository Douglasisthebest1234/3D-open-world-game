'use strict';
/* =========================================================================
 * player.js — The explorer.  A jointed procedural character with layered
 * animation (walk / run / sprint / crouch / jump / swim / climb / glide /
 * ride / attack / gather / build / interact), a full movement controller
 * (terrain + box collision, stepping, climbing, swimming, gliding, updrafts,
 * fall damage), survival stats, gathering, fishing, combat and the smooth
 * third-person camera.
 * ========================================================================= */

const NODE_NAMES = {
  oak: 'Oak Tree', birch: 'Birch Tree', pine: 'Pine Tree', snow_pine: 'Snowy Pine', palm: 'Palm Tree', jungle_tree: 'Jungle Tree',
  cherry: 'Cherry Tree', willow: 'Willow', dead_tree: 'Dead Tree', cactus: 'Cactus', giant_mushroom: 'Giant Mushroom',
  glow_mushroom: 'Glowing Mushroom', fae_tree: 'Fae Tree', crystal_spire: 'Crystal Spire', boulder: 'Boulder',
  sandstone_rock: 'Sandstone', ice_rock: 'Ice Rock', obsidian_rock: 'Obsidian', iron_ore: 'Iron Deposit', gold_ore: 'Gold Deposit',
  gem_ruby: 'Ruby Deposit', gem_sapphire: 'Sapphire Deposit', gem_emerald: 'Emerald Deposit', gem_amethyst: 'Amethyst Deposit',
  crystal_node: 'Crystal Cluster', ember_node: 'Ember Vein', frost_node: 'Frost Crystal', rock: 'Rock', beach_rock: 'Rock',
  mossy_rock: 'Mossy Rock', bush: 'Bush', berry_bush: 'Berry Bush', fern: 'Fern', reed: 'Reeds', dry_shrub: 'Dry Shrub',
  fallen_log: 'Fallen Log', flower_patch: 'Flowers', herb: 'Wild Herb', mushroom_small: 'Mushrooms', glowcap: 'Glowcaps',
  moonpetal: 'Moonpetal', shell_cluster: 'Seashells', driftwood: 'Driftwood',
};
const TIER_TOOL_NAMES = { axe: ['Hands', 'Wooden Axe', 'Stone Axe', 'Iron Axe', 'Crystal Axe'], pickaxe: ['Hands', 'Wooden Pickaxe', 'Stone Pickaxe', 'Iron Pickaxe', 'Crystal Pickaxe', 'Diamond Pickaxe'] };

const PCOL = { tunic: 0x4f8a5a, tunic2: 0x3f7048, scarf: 0xd0543a, pants: 0x5a4632, skin: 0xf0c8a0, hair: 0x6a4022, boots: 0x4a3426, pack: 0x9a7448, belt: 0x5a3e24 };

/* --------------------------------------------------------------- model */
function buildPlayerModel() {
  const mesh = (parts, glow) => {
    const m = new THREE.Mesh(U.mergeParts(parts), glow ? MATS.charGlow : MATS.char);
    m.castShadow = true; m.receiveShadow = false;
    return m;
  };
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  torso.add(mesh([
    P(G.box(0.5, 0.56, 0.3), PCOL.tunic, { y: 0.32, top: PCOL.tunic }),
    P(G.box(0.52, 0.2, 0.32), PCOL.tunic2, { y: 0.08 }),
    P(G.box(0.53, 0.07, 0.33), PCOL.belt, { y: 0.12 }),
    P(G.box(0.08, 0.07, 0.02), 0xd9b440, { y: 0.12, z: 0.17 }),
    P(G.box(0.44, 0.1, 0.34), PCOL.scarf, { y: 0.6 }),
    P(G.box(0.14, 0.3, 0.04), PCOL.scarf, { x: 0.12, y: 0.42, z: -0.17, rz: 0.15 }),
    P(G.box(0.38, 0.42, 0.18), PCOL.pack, { y: 0.34, z: -0.24 }),
    P(G.box(0.4, 0.06, 0.2), PCOL.belt, { y: 0.5, z: -0.24 }),
    P(G.cyl(0.08, 0.08, 0.44, 7), 0xc8b490, { y: 0.6, z: -0.26, rz: Math.PI / 2 }),
  ]));
  // Armour overlays.
  const armor = {};
  const mkArmor = (c, c2) => mesh([P(G.box(0.56, 0.44, 0.36), c, { y: 0.36 }), P(G.box(0.2, 0.12, 0.38), c2, { x: -0.22, y: 0.56 }), P(G.box(0.2, 0.12, 0.38), c2, { x: 0.22, y: 0.56 })]);
  armor.leather_armor = mkArmor(0x8a5a34, 0x6b4428);
  armor.iron_armor = mkArmor(0xb8bcc6, 0x8a8e98);
  armor.crystal_armor = mkArmor(0x7ad8f0, 0xb08cff);
  for (const k in armor) { armor[k].visible = false; torso.add(armor[k]); }
  const lanternMesh = mesh([P(G.box(0.12, 0.16, 0.12), 0xffd27a, { y: 0 }), P(G.box(0.14, 0.03, 0.14), 0x3a3a3e, { y: 0.09 })], true);
  lanternMesh.position.set(0.28, 0.08, 0.08); lanternMesh.visible = false; torso.add(lanternMesh);
  const gliderPack = mesh([P(G.cyl(0.07, 0.07, 0.9, 6), 0xe8d8b0, { rz: Math.PI / 2 }), P(G.box(0.95, 0.04, 0.04), 0x6b4428, { y: 0.07 })]);
  gliderPack.position.set(0, 0.72, -0.3); gliderPack.visible = false; torso.add(gliderPack);
  const glider = mesh([
    P(G.box(3.4, 0.03, 1.1), 0xe8d0a0, { z: -0.1 }),
    P(G.box(3.2, 0.035, 0.3), 0xd0543a, { z: -0.6 }),
    P(G.cyl(0.03, 0.03, 3.5, 5), 0x6b4428, { rz: Math.PI / 2, z: 0.42 }),
    P(G.cyl(0.03, 0.03, 1.4, 5), 0x6b4428, { rx: Math.PI / 2, y: -0.02 }),
  ]);
  glider.position.set(0, 1.0, -0.1); glider.visible = false; torso.add(glider);

  const neck = new THREE.Group(); neck.position.y = 0.64; torso.add(neck);
  neck.add(mesh([
    P(G.box(0.34, 0.34, 0.32), PCOL.skin, { y: 0.18 }),
    P(G.box(0.37, 0.12, 0.35), PCOL.hair, { y: 0.34 }),
    P(G.box(0.36, 0.26, 0.08), PCOL.hair, { y: 0.24, z: -0.15 }),
    P(G.box(0.06, 0.2, 0.3), PCOL.hair, { x: -0.17, y: 0.26, z: -0.02 }),
    P(G.box(0.06, 0.2, 0.3), PCOL.hair, { x: 0.17, y: 0.26, z: -0.02 }),
    P(G.box(0.2, 0.06, 0.08), PCOL.hair, { x: 0.06, y: 0.33, z: 0.15, rz: -0.25 }),
    P(G.box(0.05, 0.06, 0.02), 0x2a1a12, { x: -0.08, y: 0.19, z: 0.162 }),
    P(G.box(0.05, 0.06, 0.02), 0x2a1a12, { x: 0.08, y: 0.19, z: 0.162 }),
    P(G.box(0.05, 0.07, 0.05), 0xe4b48a, { y: 0.12, z: 0.17 }),
    P(G.box(0.1, 0.02, 0.02), 0xb86a5a, { y: 0.06, z: 0.162 }),
  ]));
  const mask = mesh([P(G.box(0.3, 0.12, 0.05), 0x5fb8ff, { y: 0.2, z: 0.18 }), P(G.box(0.38, 0.04, 0.36), 0x2a2a30, { y: 0.2 })]);
  mask.visible = false; neck.add(mask);

  const arms = [], elbows = [];
  let holder = null;
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.33, 0.52, 0); torso.add(sh);
    sh.add(mesh([P(G.box(0.15, 0.32, 0.15), PCOL.tunic, { y: -0.14 })]));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(mesh([P(G.box(0.13, 0.28, 0.13), PCOL.skin, { y: -0.13 }), P(G.box(0.15, 0.08, 0.15), PCOL.tunic2, { y: -0.02 }), P(G.box(0.14, 0.12, 0.14), PCOL.skin, { y: -0.33 })]));
    arms.push(sh); elbows.push(el);
    if (s === -1) { holder = new THREE.Group(); holder.position.set(0, -0.34, 0.03); el.add(holder); }
  }
  const legs = [], knees = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.13, 0.02, 0); hips.add(hip);
    hip.add(mesh([P(G.box(0.19, 0.48, 0.21), PCOL.pants, { y: -0.23 })]));
    const kn = new THREE.Group(); kn.position.y = -0.46; hip.add(kn);
    kn.add(mesh([P(G.box(0.17, 0.36, 0.19), PCOL.pants, { y: -0.17 }), P(G.box(0.2, 0.18, 0.3), PCOL.boots, { y: -0.4, z: 0.04 }), P(G.box(0.21, 0.06, 0.22), PCOL.boots, { y: -0.26 })]));
    legs.push(hip); knees.push(kn);
  }
  return { root, hips, torso, neck, arms, elbows, legs, knees, holder, armor, mask, lanternMesh, gliderPack, glider };
}

const TOOL_MESH_CACHE = new Map();
function buildToolMesh(id) {
  if (TOOL_MESH_CACHE.has(id)) return TOOL_MESH_CACHE.get(id);
  const def = ITEMS[id];
  const tint = def && def.tint ? parseInt(def.tint.slice(1), 16) : 0x9a9a9a;
  const t = def && def.tool ? def.tool.type : null;
  const wood = 0x7a5536;
  let parts = [], glow = [];
  const crystal = def && def.tool && def.tool.tier >= 4;
  const head = crystal ? glow : parts;
  if (t === 'axe') {
    parts.push(P(G.cyl(0.03, 0.035, 0.75, 5), wood, { y: 0.28 }));
    head.push(P(G.box(0.05, 0.18, 0.24), tint, { y: 0.55, z: 0.12 }));
    head.push(P(G.box(0.05, 0.24, 0.06), tint, { y: 0.55, z: 0.25 }));
  } else if (t === 'pickaxe') {
    parts.push(P(G.cyl(0.03, 0.035, 0.78, 5), wood, { y: 0.29 }));
    head.push(P(G.box(0.05, 0.07, 0.6), tint, { y: 0.62, rx: 0.12 }));
    head.push(P(G.cone(0.04, 0.16, 4), tint, { y: 0.6, z: 0.36, rx: Math.PI / 2 }));
    head.push(P(G.cone(0.04, 0.16, 4), tint, { y: 0.6, z: -0.36, rx: -Math.PI / 2 }));
  } else if (t === 'sword') {
    parts.push(P(G.cyl(0.03, 0.03, 0.2, 5), 0x3a2a1a, { y: 0.02 }));
    parts.push(P(G.box(0.24, 0.04, 0.06), 0xc8a040, { y: 0.13 }));
    head.push(P(G.box(0.07, 0.72, 0.02), tint, { y: 0.5 }));
    head.push(P(G.cone(0.035, 0.12, 4), tint, { y: 0.92, sz: 0.3 }));
  } else if (t === 'staff') {
    parts.push(P(G.cyl(0.03, 0.035, 1.3, 5), 0x5e4630, { y: 0.35 }));
    parts.push(P(G.torus(0.09, 0.02, 4, 8), 0xc8a040, { y: 1.0, rx: Math.PI / 2 }));
    glow.push(P(G.oct(0.11), 0x7af5ff, { y: 1.12, sy: 1.5 }));
  } else if (t === 'rod') {
    parts.push(P(G.cyl(0.015, 0.03, 1.5, 5), 0x8a6a40, { y: 0.55 }));
    parts.push(P(G.cyl(0.05, 0.05, 0.05, 8), 0x3a3a3e, { y: 0.05, z: 0.05, rz: Math.PI / 2 }));
  } else return null;
  const grp = new THREE.Group();
  if (parts.length) { const m = new THREE.Mesh(U.mergeParts(parts), MATS.char); m.castShadow = true; grp.add(m); }
  if (glow.length) { const m = new THREE.Mesh(U.mergeParts(glow), MATS.charGlow); grp.add(m); }
  grp.rotation.x = Math.PI / 2;
  TOOL_MESH_CACHE.set(id, grp);
  return grp;
}

/* --------------------------------------------------------------- player */
class Player {
  constructor(game) {
    this.game = game;
    this.model = buildPlayerModel();
    game.scene.add(this.model.root);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.camYaw = 0; this.camPitch = 0.28; this.camDist = 6.5; this.camDistCur = 6.5;
    this.camPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.radius = 0.35; this.height = 1.75; this.stepUp = 0.55;
    this.light = new THREE.PointLight(0xffd8a0, 0, 20, 2);
    game.scene.add(this.light);
    this.fishLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
    this.fishLine.frustumCulled = false; this.fishLine.visible = false;
    game.scene.add(this.fishLine);
    this.bobber = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xff4a3a }));
    this.bobber.visible = false;
    game.scene.add(this.bobber);
    this.tmpRes = { hit: false, box: null, nx: 0, nz: 0 };
    this.tmpTrees = [];
    this.tmpV = new THREE.Vector3();
    this.tmpV2 = new THREE.Vector3();
    this.heldId = null;
    this.reset();
  }

  reset() {
    this.vel.set(0, 0, 0);
    this.baseHealth = 100; this.baseStamina = 100;
    this.maxHealth = 100; this.maxStamina = 100;
    this.health = 100; this.stamina = 100; this.oxygen = CONFIG.MAX_OXYGEN;
    this.onGround = true; this.swimming = false; this.underwater = false; this.climbing = false; this.gliding = false;
    this.crouching = false; this.sprinting = false; this.walkMode = false; this.exhausted = false;
    this.dead = false; this.lift = null; this.vehicle = null; this.riding = false;
    this.action = null; this.attackCd = 0; this.gatherCd = 0; this.invuln = 0; this.hurtT = 0;
    this.sinceDamage = 99; this.staminaDelay = 0; this.staminaBuff = 0;
    this.fallPeak = null; this.doubleJumpUsed = false; this.jumpBuffer = 0; this.coyote = 0;
    this.phase = 0; this.speedH = 0; this.stepDist = 0;
    this.fishing = null; this.prompt = null; this.gatherTarget = null;
    this.shakeT = 0; this.shakeAmp = 0;
    this.pendingHit = null;
    this.model.root.rotation.set(0, 0, 0);
    this.abilities = { speed: 1, swim: 1, oxygen: 0, featherfall: false, doubleJump: false };
    this.fishLine.visible = false; this.bobber.visible = false;
  }

  refreshAbilities() {
    const c = this.game.crafting;
    this.abilities = {
      speed: c.hasAbility('Trailblazer') ? 1.1 : 1,
      swim: c.hasAbility('Strong Swimmer') ? 1.3 : 1,
      oxygen: c.hasAbility('Strong Swimmer') ? 10 : 0,
      featherfall: c.hasAbility('Featherfall'),
      doubleJump: c.hasAbility('Aether Leap'),
    };
    this.maxHealth = this.baseHealth + (c.hasAbility('Vitality') ? 40 : 0);
    this.maxStamina = this.baseStamina + (c.hasAbility('Endurance') ? 40 : 0);
    this.health = Math.min(this.health, this.maxHealth);
    this.stamina = Math.min(this.stamina, this.maxStamina);
  }

  get maxOxygen() { return CONFIG.MAX_OXYGEN + this.game.inventory.stat('oxygen') + this.abilities.oxygen; }

  placeAt(x, y, z, yaw) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    if (yaw !== undefined) { this.yaw = yaw; this.camYaw = yaw; }
    this.fallPeak = null;
    this.model.root.position.copy(this.pos);
    this.snapCamera();
  }

  /* ------------------------------------------------------------ hooks */
  takeDamage(n, source) {
    const g = this.game;
    if (this.dead || this.invuln > 0 || g.state !== 'playing' || g.admin.god) return;
    const dmg = n * (1 - g.inventory.armor());
    this.health -= dmg;
    this.invuln = 0.35;
    this.hurtT = 0.3;
    this.sinceDamage = 0;
    this.shake(0.25);
    g.audio.play('hurt');
    g.ui.damageFlash();
    if (this.fishing) this.stopFishing();
    if (this.health <= 0) this.die(source);
  }

  heal(n) {
    this.health = Math.min(this.maxHealth, this.health + n);
    this.game.ui.floatText(`+${Math.round(n)}`, this.pos.x, this.pos.y + 2.1, this.pos.z, '#8dff9a');
  }

  shake(a) { this.shakeAmp = Math.max(this.shakeAmp, a); this.shakeT = 0.4; }

  playAction(name, dur) { this.action = { name, t: 0, dur: dur || 0.5 }; }

  startLift(targetY, x, z) {
    if (this.vehicle) return;
    this.lift = { targetY, x, z, phase: 'up' };
    this.gliding = false; this.climbing = false;
    this.game.audio.play('glide');
  }

  mount(v) { this.vehicle = v; this.riding = true; this.gliding = false; this.climbing = false; this.swimming = false; this.stopFishing(); }

  dismount(x, y, z) {
    this.vehicle = null; this.riding = false;
    this.pos.set(x, y + 0.2, z);
    this.vel.set(0, 0, 0);
    this.fallPeak = null;
  }

  ride(v, dt) {
    this.pos.set(v.x, v.y + v.def.seat, v.z);
    this.yaw = v.yaw;
    this.speedH = Math.abs(v.speed);
    this.oxygen = Math.min(this.maxOxygen, this.oxygen + dt * 6);
    this.regen(dt, false);
  }

  die(source) {
    const g = this.game;
    this.dead = true;
    this.health = 0;
    this.gliding = false; this.climbing = false;
    g.progression.stats.deaths++;
    g.audio.play('death');
    if (g.vehicles.active) g.vehicles.dismount();
    this.stopFishing();
    g.building.toggle(false);
    g.ui.showDeath(source);
  }

  respawn() {
    const g = this.game;
    const sp = g.spawnPoint;
    if (g.interior) g.exitInterior(true);
    this.dead = false;
    this.health = this.maxHealth; this.stamina = this.maxStamina; this.oxygen = this.maxOxygen;
    this.model.root.rotation.set(0, 0, 0);
    g.world.forceLoad(sp.x, sp.z, 1);
    let y = Math.max(g.world.groundHeight(sp.x, sp.z), sp.y);
    const b = g.collision.groundAt(sp.x, sp.z, sp.y + 1, 1.2, 0.3);
    if (b > y) y = b;
    this.placeAt(sp.x, y + 0.05, sp.z);
    this.invuln = 2;
    g.wildlife.setBoss && g.wildlife.setBoss(null);
    g.ui.setBoss(null);
  }

  stopFishing() {
    this.fishing = null;
    this.fishLine.visible = false;
    this.bobber.visible = false;
  }

  /* ------------------------------------------------------------ ground */
  groundAt(x, z, y) {
    const g = this.game;
    let gy;
    if (g.interior) gy = g.interior.floorY;
    else gy = g.world.groundHeight(x, z);
    const b = g.collision.groundAt(x, z, y, this.stepUp, this.radius * 0.6);
    return b > gy ? b : gy;
  }

  /* ------------------------------------------------------------ update */
  update(dt, input, canAct) {
    const g = this.game;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.gatherCd = Math.max(0, this.gatherCd - dt);
    this.staminaBuff = Math.max(0, this.staminaBuff - dt);
    this.sinceDamage += dt;
    if (this.action) { this.action.t += dt; if (this.action.t >= this.action.dur) this.action = null; }
    this.prompt = null;
    this.gatherTarget = null;

    // Camera look.
    if ((input.locked || input.dragging) && canAct !== 'none') {
      const s = 0.0024 * SETTINGS.mouseSensitivity;
      this.camYaw -= input.mouse.dx * s;
      this.camPitch += input.mouse.dy * s * (SETTINGS.invertY ? -1 : 1);
      this.camPitch = U.clamp(this.camPitch, -0.9, 1.35);
      if (input.mouse.wheel && !g.building.active) this.camDist = U.clamp(this.camDist + input.mouse.wheel * 0.8, 2.5, 16);
    }

    if (this.dead) {
      this.model.root.rotation.x = U.damp(this.model.root.rotation.x, -Math.PI / 2, 4, dt);
      this.updateCamera(dt);
      return;
    }

    const acting = canAct === true;
    if (g.vehicles.update(dt, acting ? input : NULL_INPUT)) {
      if (acting && input.wasPressed('KeyE')) g.vehicles.dismount();
      this.prompt = { key: 'E', text: `Disembark ${g.vehicles.active ? g.vehicles.active.def.name : ''}`, icon: '⛵' };
      this.animate(dt);
      this.updateCamera(dt);
      this.updateLight(dt);
      return;
    }

    if (this.lift) {
      this.updateLift(dt);
      this.animate(dt);
      this.updateCamera(dt);
      return;
    }

    if (g.admin.fly) this.updateFly(dt, acting ? input : NULL_INPUT);
    else this.updateMovement(dt, acting ? input : NULL_INPUT);
    if (acting) this.updateActions(dt, input);
    else if (this.fishing) this.updateFishing(dt, NULL_INPUT);
    this.updateHazards(dt);
    if (g.admin.infiniteStamina) this.stamina = this.maxStamina;
    if (g.admin.god) this.oxygen = this.maxOxygen;
    this.animate(dt);
    this.updateCamera(dt);
    this.updateLight(dt);
  }

  updateLift(dt) {
    const L = this.lift;
    this.fallPeak = null;
    if (L.phase === 'up') {
      if (L.targetY < this.pos.y - 2) L.phase = 'down';
      else {
        this.pos.y += dt * (L.targetY - this.pos.y > 10 ? 18 : 9);
        if (this.pos.y >= L.targetY + 1.5) L.phase = 'over';
      }
    }
    if (L.phase === 'down') {
      // Drift out past the edge first, then float gently down.
      const dx = L.x - this.pos.x, dz = L.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { const k = Math.min(1, dt * 8 / d); this.pos.x += dx * k; this.pos.z += dz * k; this.yaw = Math.atan2(dx, dz); }
      else this.pos.y = Math.max(L.targetY, this.pos.y - dt * 14);
      if (this.pos.y <= L.targetY + 0.01 && d <= 0.3) { this.lift = null; this.vel.set(0, 0, 0); this.onGround = true; }
      this.model.root.position.copy(this.pos);
      return;
    }
    if (L.phase === 'over') {
      const dx = L.x - this.pos.x, dz = L.z - this.pos.z, d = Math.hypot(dx, dz);
      this.yaw = Math.atan2(dx, dz);
      if (d > 0.4) { const k = Math.min(1, dt * 10 / d); this.pos.x += dx * k; this.pos.z += dz * k; }
      this.pos.y = U.damp(this.pos.y, L.targetY + 1, 3, dt);
      if (d <= 0.4) { this.lift = null; this.vel.set(0, 0, 0); }
    }
    this.model.root.position.copy(this.pos);
  }

  /* Admin free flight: WASD along the camera, Space up, C / Ctrl down, Shift faster. */
  updateFly(dt, input) {
    let ix = 0, iz = 0, iy = 0;
    if (input.isDown('KeyW')) iz += 1;
    if (input.isDown('KeyS')) iz -= 1;
    if (input.isDown('KeyA')) ix += 1;
    if (input.isDown('KeyD')) ix -= 1;
    if (input.isDown('Space')) iy += 1;
    if (input.isDown('KeyC') || input.isDown('ControlLeft')) iy -= 1;
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
    const mx = fx * iz - rx * ix, mz = fz * iz - rz * ix;
    const fast = input.isDown('ShiftLeft') || input.isDown('ShiftRight') ? 3 : 1;
    const sp = 16 * fast * this.game.admin.speed;
    this.vel.x = U.damp(this.vel.x, mx * sp, 8, dt);
    this.vel.z = U.damp(this.vel.z, mz * sp, 8, dt);
    this.vel.y = U.damp(this.vel.y, iy * sp * 0.75, 8, dt);
    const ox = this.pos.x, oz = this.pos.z;
    this.pos.addScaledVector(this.vel, dt);
    const gy = this.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.5);
    if (this.pos.y < gy) { this.pos.y = gy; if (this.vel.y < 0) this.vel.y = 0; }
    this.onGround = this.pos.y - gy < 0.05;
    this.gliding = this.climbing = this.swimming = this.underwater = this.crouching = false;
    this.fallPeak = null;
    this.speedH = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4);
    if (Math.hypot(mx, mz) > 0.01) this.yaw = U.dampAngle(this.yaw, Math.atan2(mx, mz), 10, dt);
    this.model.root.position.copy(this.pos);
  }

  /* True while inside a sky-island updraft beam (it carries a glider upward). */
  inUpdraft() {
    if (this.game.interior) return false;
    for (const L of this.game.landmarks.loaded.values()) {
      const m = L.updraftMesh;
      if (!m) continue;
      const top = m.position.y + m.geometry.parameters.height / 2 + 4;
      if (this.pos.y < top && Math.hypot(this.pos.x - m.position.x, this.pos.z - m.position.z) < 3.2) return true;
    }
    return false;
  }

  updateMovement(dt, input) {
    const g = this.game, pl = this;
    const inv = g.inventory;
    const inInt = !!g.interior;
    // Input direction relative to the camera.
    let ix = 0, iz = 0;
    if (input.isDown('KeyW')) iz += 1;
    if (input.isDown('KeyS')) iz -= 1;
    if (input.isDown('KeyA')) ix += 1;
    if (input.isDown('KeyD')) ix -= 1;
    const il = Math.hypot(ix, iz);
    if (il > 0) { ix /= il; iz /= il; }
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
    let mx = fx * iz - rx * ix, mz = fz * iz - rz * ix;
    const moving = il > 0;

    if (input.wasPressed('KeyC') && !this.swimming) {
      if (this.gliding) { this.gliding = false; this.fallPeak = this.pos.y; } // fold the glider and drop
      else this.crouching = !this.crouching;
    }
    if (input.wasPressed('CapsLock')) this.walkMode = !this.walkMode;
    if (input.wasPressed('Space')) this.jumpBuffer = 0.15;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

    const waterY = inInt ? -Infinity : g.water.waveHeight(this.pos.x, this.pos.z);
    const groundY = this.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.1);
    const deepWater = !inInt && groundY < waterY - 1.25;
    // Enter / leave swimming.
    if (deepWater && this.pos.y < waterY - 0.95 && !this.climbing) {
      if (!this.swimming) {
        this.swimming = true; this.gliding = false; this.crouching = false;
        if (this.vel.y < -6) g.audio.play('splash'); else g.audio.play('splashSmall');
        this.fallPeak = null;
        this.stopFishing();
      }
    } else if (this.swimming && (!deepWater || this.pos.y > waterY - 0.6)) {
      this.swimming = false;
    }

    const wantSprint = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && moving && !this.crouching;
    if (this.stamina <= 0.5) this.exhausted = true;
    if (this.exhausted && this.stamina > 25) this.exhausted = false;
    this.sprinting = wantSprint && !this.exhausted && !this.climbing;
    const equipSpeed = 1 + inv.stat('speed');
    let speed;
    if (this.swimming) speed = (this.sprinting ? 5.6 : 3.6) * this.abilities.swim * (1 + inv.stat('swim'));
    else if (this.crouching) speed = 2.4;
    else if (this.sprinting) speed = 10.5;
    else if (this.walkMode) speed = 2.8;
    else speed = 6.2;
    if (!this.swimming) speed *= equipSpeed * this.abilities.speed;
    speed *= g.admin.speed;
    if (this.action && (this.action.name === 'gather' || this.action.name === 'build')) speed *= 0.4;
    const drainMul = this.staminaBuff > 0 ? 0.5 : 1;

    // ---- Climbing ----
    if (this.climbing) {
      const climbCost = 9 * (1 - inv.stat('climb')) * drainMul;
      this.stamina -= climbCost * dt;
      this.staminaDelay = 0.8;
      const wantUp = iz > 0;
      if (!wantUp || this.stamina <= 0 || this.jumpBuffer > 0) {
        this.climbing = false;
        if (this.jumpBuffer > 0 && this.stamina > 5) {
          this.vel.set(-Math.sin(this.yaw) * 4, 7, -Math.cos(this.yaw) * 4);
          this.stamina -= 5;
          this.jumpBuffer = 0;
        } else this.vel.set(0, 0, 0);
        this.fallPeak = this.pos.y;
      } else {
        this.pos.y += 3.0 * dt;
        this.phase += dt * 6;
        const cx = this.pos.x + Math.sin(this.yaw) * 0.45, cz = this.pos.z + Math.cos(this.yaw) * 0.45;
        const ahead = this.groundAt(cx, cz, this.pos.y + 0.3);
        if (ahead <= this.pos.y + 0.25) {
          // Mantle onto the top.
          this.pos.x = cx; this.pos.z = cz;
          this.pos.y = Math.max(this.pos.y, ahead);
          this.climbing = false;
          this.vel.set(0, 0, 0);
          this.onGround = true;
          this.fallPeak = null;
        }
        this.resolveCollisions(true);
        this.model.root.position.copy(this.pos);
        this.speedH = 0;
        return;
      }
    }

    // ---- Horizontal velocity ----
    const accel = this.onGround || this.swimming ? 14 : 3.5;
    let tvx = mx * speed, tvz = mz * speed;
    if (this.gliding) {
      const gs = 12.5;
      const gx = Math.sin(this.camYaw), gz = Math.cos(this.camYaw);
      tvx = gx * gs + mx * 3; tvz = gz * gs + mz * 3;
    }
    this.vel.x = U.damp(this.vel.x, tvx, accel, dt);
    this.vel.z = U.damp(this.vel.z, tvz, accel, dt);

    // ---- Vertical ----
    if (this.swimming) {
      const surf = waterY - 1.25;
      if (input.isDown('Space')) this.vel.y = U.damp(this.vel.y, 3.2, 6, dt);
      else if (input.isDown('KeyC') || input.isDown('ControlLeft')) this.vel.y = U.damp(this.vel.y, -3.2, 6, dt);
      else this.vel.y = U.damp(this.vel.y, (surf - this.pos.y) * 2.4, 5, dt);
      if (this.sprinting) { this.stamina -= 8 * drainMul * dt; this.staminaDelay = 0.6; }
      this.onGround = false;
      this.coyote = 0;
    } else {
      if (this.onGround) { this.coyote = 0.12; this.doubleJumpUsed = false; }
      else this.coyote = Math.max(0, this.coyote - dt);
      // A carried glider works too — it doesn't have to sit in the back slot.
      const canGlide = !this.onGround && !this.climbing && this.coyote <= 0 && this.pos.y - groundY > 1.5 &&
        (inv.stat('glide') > 0 || inv.count('glider') > 0);
      const deployGlider = () => {
        this.gliding = true; this.jumpBuffer = 0; this.crouching = false;
        g.audio.play('glide');
      };
      if (this.jumpBuffer > 0) {
        if (this.coyote > 0 && !this.crouching) {
          this.vel.y = 9.6;
          this.onGround = false; this.coyote = 0; this.jumpBuffer = 0;
          this.stamina -= 3; this.staminaDelay = 0.5;
          g.progression.stats.jumps++;
          g.audio.play('jump');
        } else if (this.crouching && this.onGround) {
          this.crouching = false; this.jumpBuffer = 0;
        } else if (this.gliding) {
          this.jumpBuffer = 0; // extra taps keep gliding; C folds the glider
        } else if (!this.onGround && this.abilities.doubleJump && !this.doubleJumpUsed && this.stamina > 8) {
          this.doubleJumpUsed = true; this.vel.y = 9; this.jumpBuffer = 0; this.stamina -= 8;
          this.fallPeak = this.pos.y;
          g.audio.play('magic', { volume: 0.5 });
          g.combat.burst(this.pos.x, this.pos.y + 0.2, this.pos.z, 'spark');
        } else if (canGlide) {
          deployGlider();
        }
      }
      // Holding Space while falling opens the glider automatically.
      if (!this.gliding && canGlide && input.isDown('Space') && this.vel.y < -4) deployGlider();
      if (this.gliding) {
        if (this.inUpdraft()) this.vel.y = U.damp(this.vel.y, 9, 2.5, dt);
        else if (this.vel.y > -2.3) this.vel.y = Math.max(this.vel.y - 16 * dt, -2.3);
        else this.vel.y = U.damp(this.vel.y, -2.3, 5, dt); // ease out of a fast fall
        this.fallPeak = this.pos.y;
        g.progression.stats.distanceGlided += Math.hypot(this.vel.x, this.vel.z) * dt;
      } else {
        this.vel.y -= CONFIG.GRAVITY * dt;
        if (this.vel.y < -55) this.vel.y = -55;
      }
    }

    // Sprint stamina.
    if (this.sprinting && !this.swimming && this.onGround) { this.stamina -= 13 * drainMul * dt; this.staminaDelay = 0.8; }

    // ---- Integrate ----
    const ox = this.pos.x, oz = this.pos.z, oy = this.pos.y;
    let nx = ox + this.vel.x * dt, nz = oz + this.vel.z * dt;
    // Steep terrain check (heightfield cliffs).
    if (!inInt && (this.onGround || this.swimming) && !this.gliding) {
      const gN = this.groundAt(nx, nz, this.pos.y + this.stepUp);
      const rise = gN - this.pos.y;
      const hd = Math.hypot(nx - ox, nz - oz);
      if (hd > 1e-4 && rise > 0.12 && rise / hd > 1.35) {
        // Too steep to walk.
        if (moving && iz > 0 && this.stamina > 3 && !this.crouching && !this.swimming) {
          this.climbing = true; this.vel.set(0, 0, 0);
          this.yaw = Math.atan2(nx - ox, nz - oz);
        }
        nx = ox; nz = oz; this.vel.x *= 0.2; this.vel.z *= 0.2;
      }
    }
    this.pos.x = nx; this.pos.z = nz;
    this.pos.y += this.vel.y * dt;
    const hit = this.resolveCollisions(false);
    if (hit && this.tmpRes.box && this.tmpRes.box.climbable && moving && iz > 0 && !this.swimming && this.stamina > 3 && !this.crouching) {
      const b = this.tmpRes.box;
      const into = -(this.tmpRes.nx * mx + this.tmpRes.nz * mz);
      if (into > 0.5 && b.top - this.pos.y > 0.9 && b.top - this.pos.y < 40) {
        this.climbing = true; this.gliding = false;
        this.vel.set(0, 0, 0);
        this.yaw = Math.atan2(-this.tmpRes.nx, -this.tmpRes.nz);
      }
    }

    // Ceiling.
    if (this.vel.y > 0) {
      const ceil = g.interior ? Math.min(g.interior.floorY + g.interior.H_CEIL, g.collision.ceilingAt(this.pos.x, this.pos.z, this.pos.y + this.height, this.radius * 0.6)) : g.collision.ceilingAt(this.pos.x, this.pos.z, this.pos.y + this.height, this.radius * 0.6);
      if (this.pos.y + this.height > ceil && oy + this.height <= ceil + 0.05) { this.pos.y = ceil - this.height; this.vel.y = 0; }
    }

    // Ground.
    const gy = this.groundAt(this.pos.x, this.pos.z, Math.max(this.pos.y, oy) + 0.05);
    const wasGround = this.onGround;
    if (this.pos.y <= gy + 0.02 || (wasGround && !this.swimming && this.vel.y <= 0 && this.pos.y - gy < 0.65 && !this.gliding)) {
      if (!wasGround && !this.swimming) this.land(gy);
      this.pos.y = gy;
      if (this.vel.y < 0) this.vel.y = 0;
      this.onGround = !this.swimming || this.pos.y > waterY - 1.0;
      this.gliding = false;
    } else {
      if (wasGround && !this.swimming) this.fallPeak = this.pos.y;
      this.onGround = false;
    }
    if (!this.onGround && !this.swimming && !this.gliding) this.fallPeak = this.fallPeak === null ? this.pos.y : Math.max(this.fallPeak, this.pos.y);
    if (this.swimming) this.fallPeak = null;
    if (this.swimming && this.pos.y < gy) this.pos.y = gy;

    // Facing.
    const hs = Math.hypot(this.pos.x - ox, this.pos.z - oz) / Math.max(dt, 1e-4);
    this.speedH = hs;
    if (this.gliding) this.yaw = U.dampAngle(this.yaw, Math.atan2(this.vel.x, this.vel.z), 6, dt);
    else if (moving && !(this.action && this.action.name === 'swing')) this.yaw = U.dampAngle(this.yaw, Math.atan2(mx, mz), 12, dt);

    // Stats.
    const step = Math.hypot(this.pos.x - ox, this.pos.z - oz);
    if (step < 5) {
      g.progression.stats.distance += step;
      if (this.swimming) g.progression.stats.distanceSwum += step;
    }
    if (!inInt) g.progression.stats.maxHeight = Math.max(g.progression.stats.maxHeight, this.pos.y);
    // Footsteps.
    if (this.onGround && hs > 0.5) {
      this.stepDist += step;
      const stride = this.sprinting ? 2.1 : this.crouching ? 1.0 : 1.5;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        const b = g.currentBiome;
        const snow = b && (b.precip === 'snow' || b.id === 'tundra');
        g.audio.play(this.pos.y < waterY + 0.1 ? 'stepWater' : snow ? 'stepSnow' : 'step', { volume: this.crouching ? 0.4 : this.sprinting ? 1.2 : 0.9 });
      }
    }
    this.underwater = this.swimming && this.pos.y + 1.55 < waterY;
    this.waterY = waterY;
    this.regen(dt, this.sprinting || this.climbing);
    this.model.root.position.copy(this.pos);
  }

  land(gy) {
    const g = this.game;
    const fall = this.fallPeak !== null ? this.fallPeak - gy : 0;
    this.fallPeak = null;
    if (fall > 1.2) g.audio.play('land', { volume: U.clamp(fall / 8, 0.3, 1) });
    if (fall > 10 && !this.abilities.featherfall) {
      const dmg = (fall - 10) * 5.5;
      this.takeDamage(dmg, 'a long fall');
      this.shake(0.4);
    }
  }

  resolveCollisions(climbing) {
    const g = this.game;
    let hit = false;
    const res = g.collision.resolve(this.pos, this.radius, this.height, climbing ? 0.05 : this.stepUp, this.tmpRes);
    if (res.hit) hit = true;
    if (!g.interior) {
      const trees = g.world.treesNear(this.pos.x, this.pos.z, this.radius, this.tmpTrees);
      for (const n of trees) {
        if (this.pos.y > n.y + 9 * n.scale || this.pos.y + this.height < n.y - 1) continue;
        const r = n.vt.collide * n.scale + this.radius;
        const dx = this.pos.x - n.x, dz = this.pos.z - n.z, d = Math.hypot(dx, dz);
        if (d < r && d > 1e-4) { this.pos.x = n.x + dx / d * r; this.pos.z = n.z + dz / d * r; }
      }
    }
    return hit;
  }

  regen(dt, draining) {
    if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else if (!draining) this.stamina = Math.min(this.maxStamina, this.stamina + dt * (this.staminaBuff > 0 ? 30 : 20));
    this.stamina = Math.max(0, this.stamina);
    const g = this.game;
    if (this.sinceDamage > 8 && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + dt * 0.6);
    if (g.building.near('campfire', this.pos.x, this.pos.z, 6) && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + dt * 3);
  }

  updateHazards(dt) {
    const g = this.game;
    // Oxygen.
    if (this.underwater) {
      this.oxygen -= dt;
      if (this.oxygen <= 0) {
        this.oxygen = 0;
        this.drownT = (this.drownT || 0) - dt;
        if (this.drownT <= 0) { this.drownT = 1; this.invuln = 0; this.takeDamage(10, 'drowning'); }
      }
    } else this.oxygen = Math.min(this.maxOxygen, this.oxygen + dt * 7);
    // Lava.
    if (!g.interior) {
      for (const L of g.landmarks.loaded.values()) {
        if (!L.lava) continue;
        const d2 = U.dist2(this.pos.x, this.pos.z, L.lava.x, L.lava.z);
        if (d2 < L.lava.r * L.lava.r && this.pos.y < L.lava.y + 0.8) {
          this.lavaT = (this.lavaT || 0) - dt;
          if (this.lavaT <= 0) { this.lavaT = 0.5; this.invuln = 0; this.takeDamage(14, 'molten lava'); this.vel.y = 7; this.onGround = false; }
        }
      }
    }
    // Falling out of an interior or into the void.
    if (g.interior && this.pos.y < g.interior.floorY - 20) this.placeAt(g.interior.entry.x, g.interior.entry.y, g.interior.entry.z);
    if (!g.interior && this.pos.y < -200) {
      if (g.admin.god) this.placeAt(this.pos.x, g.getGround(this.pos.x, this.pos.z, 500) + 1, this.pos.z);
      else { this.invuln = 0; this.takeDamage(9999, 'the abyss'); }
    }
  }

  updateLight(dt) {
    const g = this.game;
    const lightStat = g.inventory.stat('light');
    const dark = g.interior ? 1 : g.sky.night;
    let want = lightStat > 0 && dark > 0.25 ? 1.6 * Math.min(1, lightStat) : 0;
    // a faint glow in the Deep so you can always see your own hands
    if (g.interior && g.interior.isDeep) want = Math.max(want, 0.55);
    this.light.intensity = U.damp(this.light.intensity, want, 4, dt);
    this.light.position.set(this.pos.x, this.pos.y + 2.2, this.pos.z);
    this.model.lanternMesh.visible = g.inventory.equipment.trinket === 'lantern' || g.inventory.equipment.trinket === 'discovery_compass';
  }

  /* ------------------------------------------------------------ actions */
  facingVec() { return [Math.sin(this.yaw), Math.cos(this.yaw)]; }

  updateActions(dt, input) {
    const g = this.game, inv = g.inventory;
    // Hotbar.
    for (let i = 0; i < 9; i++) if (input.wasPressed('Digit' + (i + 1))) { inv.selected = i; inv.changed(); g.audio.play('ui'); this.stopFishing(); }
    const held = inv.held();
    this.updateHeldMesh(held ? held.id : null);
    const B = g.building;

    // Build mode keys.
    if (input.wasPressed('KeyQ')) {
      if (!B.active) {
        if (g.interior && !g.interior.isDeep) g.ui.toast('You cannot build underground.', 'warn');
        else if (this.swimming) g.ui.toast('You cannot build while swimming.', 'warn');
        else B.toggle(true);
      } else B.place();
    }
    if (B.active) {
      if (input.wasPressed('KeyR')) B.rotate(input.isDown('ShiftLeft') || input.isDown('ShiftRight'));
      if (input.wasPressed('KeyT')) B.cycleVariant();
      if (input.wasPressed('KeyX')) B.removeAt();
      if (input.wasPressed('KeyZ')) B.cycle(-1);
      if (input.wasPressed('KeyV')) B.cycle(1);
      if (input.mouse.wheel) B.cycle(input.mouse.wheel > 0 ? 1 : -1);
      if (input.mouse.leftPressed) B.place();
      if (input.mouse.rightPressed) B.toggle(false);
      if (input.wasPressed('KeyG')) { B.snap = !B.snap; g.ui.toast(`Grid snapping ${B.snap ? 'on' : 'off'}`, 'info'); }
      return;
    }

    // Interact.
    const [fx, fz] = this.facingVec();
    const cfx = Math.sin(this.camYaw), cfz = Math.cos(this.camYaw);
    const it = g.interactions.nearest(this.pos.x, this.pos.y, this.pos.z, (fx + cfx) * 0.5, (fz + cfz) * 0.5);
    if (it) {
      const label = typeof it.label === 'function' ? it.label() : it.label;
      this.prompt = { key: 'E', text: label, icon: it.icon };
      if (input.wasPressed('KeyE')) {
        this.playAction('interact', 0.45);
        g.audio.play('ui');
        it.action(it);
      }
    }

    // Mining in the Deep (hold F or the left button on a block).
    const deep = g.interior && g.interior.isDeep ? g.interior : null;
    const leftMines = deep && !this.swimming ? deep.updateMining(dt, input) : false;

    // Use held item.
    if ((input.mouse.rightPressed || input.wasPressed('KeyG')) && held) {
      if (held.block) {
        if (deep) deep.placeHeld();
        else g.ui.toast(`${held.name} can be placed as a block in the Deep — build a Mineshaft to get there.`, 'info');
      } else {
        if (held.food || held.stamina) this.playAction('eat', 0.6);
        inv.useSlot(inv.selected);
      }
    }

    // Attack.
    if (input.mouse.leftPressed && !leftMines && this.attackCd <= 0 && !this.swimming && !this.climbing) this.attack(held);
    if (this.pendingHit) {
      this.pendingHit.t -= dt;
      if (this.pendingHit.t <= 0) {
        const h = this.pendingHit; this.pendingHit = null;
        const n = g.wildlife.hitAt(this.pos.x, this.pos.y + 0.9, this.pos.z, Math.sin(this.yaw), Math.cos(this.yaw), h.range, h.dmg, 0.25);
        if (n) { this.shake(0.08); }
      }
    }

    // Fishing or gathering.
    if (held && held.tool && held.tool.type === 'rod') {
      this.updateFishing(dt, input);
    } else {
      if (this.fishing) this.stopFishing();
      this.updateGather(dt, input);
    }
  }

  attack(held) {
    const g = this.game;
    const w = g.inventory.weapon();
    if (held && held.tool && held.tool.type === 'staff') {
      if (this.stamina < 8) { g.ui.toast('Too exhausted to cast.', 'warn'); return; }
      this.stamina -= 8; this.staminaDelay = 0.8;
      this.attackCd = 0.55;
      this.playAction('cast', 0.45);
      this.yaw = this.camYaw;
      const cam = g.camera;
      const dir = this.tmpV.set(0, 0, -1).applyQuaternion(cam.quaternion);
      const sx = this.pos.x + Math.sin(this.yaw) * 0.6, sy = this.pos.y + 1.6, sz = this.pos.z + Math.cos(this.yaw) * 0.6;
      const tx = cam.position.x + dir.x * 60, ty = cam.position.y + dir.y * 60, tz = cam.position.z + dir.z * 60;
      g.combat.spawnProjectile({ kind: 'spark', x: sx, y: sy, z: sz, tx, ty, tz, speed: 34, dmg: held.tool.dmg, enemy: false });
      return;
    }
    const dmg = w ? w.dmg : 3;
    const isSword = w && w.type === 'sword';
    this.attackCd = isSword ? 0.42 : 0.55;
    this.yaw = U.lerp(this.yaw, this.yaw + U.angleDelta(this.yaw, this.camYaw), 0.7);
    this.playAction('swing', this.attackCd);
    g.audio.play('swing');
    this.pendingHit = { t: 0.14, dmg: dmg * (this.sprinting ? 1.25 : 1), range: isSword ? 2.6 : 2.0 };
  }

  toolFor(node) {
    const inv = this.game.inventory;
    const vt = node.vt;
    if (vt.tool === 'any') return { ok: true, power: 1.5, name: 'Hands' };
    const t = inv.bestTool(vt.tool);
    const tier = t ? t.tier : 0;
    if (tier < vt.tier) return { ok: false, need: TIER_TOOL_NAMES[vt.tool][vt.tier] || 'a better tool' };
    return { ok: true, power: t ? 1 + t.tier * 1.1 : 1, tool: t };
  }

  updateGather(dt, input) {
    const g = this.game;
    if (this.swimming || this.climbing) return;
    const [fx, fz] = this.facingVec();
    const nodes = g.world.nodesNear(this.pos.x, this.pos.z, 3.4);
    let best = null, bestS = Infinity;
    const cfx = Math.sin(this.camYaw), cfz = Math.cos(this.camYaw);
    for (const n of nodes) {
      if (Math.abs(n.y - this.pos.y) > 3.5) continue;
      const dx = n.x - this.pos.x, dz = n.z - this.pos.z;
      const d = Math.hypot(dx, dz) - (n.vt.collide || 0) * n.scale;
      const dd = Math.max(0.01, Math.hypot(dx, dz));
      const facing = ((dx * fx + dz * fz) + (dx * cfx + dz * cfz)) * 0.5 / dd;
      const s = d * (1.7 - facing);
      if (s < bestS) { bestS = s; best = n; }
    }
    if (!best) return;
    this.gatherTarget = best;
    const tool = this.toolFor(best);
    const name = NODE_NAMES[best.vt.id] || best.vt.id;
    const verb = best.vt.kind === 'tree' ? 'Chop' : best.vt.kind === 'plant' ? 'Gather' : 'Mine';
    if (!this.prompt) {
      this.prompt = tool.ok ? { key: 'F', text: `${verb} ${name}`, icon: best.vt.kind === 'tree' ? '🪓' : best.vt.kind === 'plant' ? '🌿' : '⛏️' }
        : { key: '', text: `${name} — requires ${tool.need}`, icon: '🔒', warn: true };
    }
    if (input.isDown('KeyF') && this.gatherCd <= 0) {
      if (!tool.ok) { if (input.wasPressed('KeyF')) { g.ui.toast(`You need a ${tool.need} to harvest this.`, 'warn'); g.audio.play('error'); } return; }
      this.gatherCd = best.vt.kind === 'plant' ? 0.35 : 0.5;
      this.yaw = Math.atan2(best.x - this.pos.x, best.z - this.pos.z);
      this.playAction('gather', this.gatherCd);
      const sfx = best.vt.kind === 'tree' ? 'chop' : best.vt.kind === 'plant' ? 'gather' : 'mine';
      g.audio.play(sfx);
      best.hp -= tool.power;
      this.shakeNode(best);
      if (best.hp <= 0) this.harvestNode(best);
    }
  }

  shakeNode(n) {
    n.wobble = 0.25;
    this.game.combat.burst(n.x, n.y + (n.vt.kind === 'tree' ? 1.2 : 0.4), n.z, n.vt.kind === 'crystal' || n.vt.kind === 'ore' ? 'crystal' : 'thorn');
  }

  harvestNode(n) {
    const g = this.game;
    g.world.harvest(n);
    const rng = new RNG(hashString(n.key) ^ g.seed);
    for (const d of n.vt.drops) {
      const [item, mn, mx, ch] = d;
      if (ch !== undefined && !rng.chance(ch)) continue;
      const k = rng.int(mn, mx);
      if (k > 0) g.inventory.add(item, k, { source: 'gather' });
    }
  }

  updateFishing(dt, input) {
    const g = this.game;
    const F = this.fishing;
    if (!F) {
      if (g.interior || this.swimming) return;
      const [fx, fz] = this.facingVec();
      let tx = 0, tz = 0, ok = false;
      for (const d of [5, 7, 9]) {
        tx = this.pos.x + fx * d; tz = this.pos.z + fz * d;
        if (g.world.groundHeight(tx, tz) < -0.9) { ok = true; break; }
      }
      if (!this.prompt) this.prompt = ok ? { key: 'F', text: 'Cast Line', icon: '🎣' } : { key: '', text: 'Face deep water to fish', icon: '🎣', warn: true };
      if (ok && input.wasPressed('KeyF')) {
        this.fishing = { state: 'wait', t: 2.5 + Math.random() * 5, x: tx, z: tz, ox: this.pos.x, oz: this.pos.z };
        this.playAction('cast', 0.6);
        g.audio.play('cast');
      }
      return;
    }
    if (Math.hypot(this.pos.x - F.ox, this.pos.z - F.oz) > 1.5) { this.stopFishing(); return; }
    F.t -= dt;
    const by = g.water.waveHeight(F.x, F.z) + (F.state === 'bite' ? -0.12 + Math.sin(performance.now() * 0.03) * 0.06 : 0.02);
    this.bobber.position.set(F.x, by, F.z);
    this.bobber.visible = true;
    const tip = this.tmpV2;
    this.model.holder.getWorldPosition(tip);
    tip.y += 1.0;
    const p = this.fishLine.geometry.attributes.position;
    p.setXYZ(0, tip.x + Math.sin(this.yaw) * 1.1, tip.y + 0.2, tip.z + Math.cos(this.yaw) * 1.1);
    p.setXYZ(1, F.x, by, F.z);
    p.needsUpdate = true;
    this.fishLine.visible = true;
    if (F.state === 'wait') {
      this.prompt = { key: 'F', text: 'Waiting for a bite… (F to reel in)', icon: '🎣' };
      if (input.wasPressed('KeyF')) { this.stopFishing(); return; }
      if (F.t <= 0) { F.state = 'bite'; F.t = 1.3; g.audio.play('bite'); g.audio.play('splashSmall', { volume: 0.5 }); }
    } else if (F.state === 'bite') {
      this.prompt = { key: 'F', text: 'A bite! Press F now!', icon: '❗', urgent: true };
      if (input.wasPressed('KeyF')) {
        this.playAction('cast', 0.5);
        const r = Math.random();
        const pl = g.progression;
        if (r < 0.72) g.inventory.add('fish', 1, { source: 'fish' });
        else if (r < 0.82) g.inventory.add('shell', 1, { source: 'fish' });
        else if (r < 0.87) g.inventory.add('pearl', 1, { source: 'fish' });
        else if (r < 0.95) g.inventory.add('gold_coin', 4 + Math.floor(Math.random() * 10), { source: 'fish' });
        else g.inventory.add('relic_fragment', 1, { source: 'fish' });
        pl.stats.fishCaught++;
        pl.encounter('fish');
        g.audio.play('splash', { volume: 0.6 });
        this.stopFishing();
        return;
      }
      if (F.t <= 0) { g.ui.toast('It got away…', 'info'); this.stopFishing(); }
    }
  }

  updateHeldMesh(id) {
    if (id === this.heldId) return;
    const h = this.model.holder;
    while (h.children.length) h.remove(h.children[0]);
    this.heldId = id;
    if (!id) return;
    const m = buildToolMesh(id);
    if (m) h.add(m);
  }

  /* ------------------------------------------------------------ animation */
  animate(dt) {
    const m = this.model, g = this.game;
    const t = performance.now() * 0.001;
    const inv = g.inventory;
    // Equipment visuals.
    for (const k in m.armor) m.armor[k].visible = inv.equipment.body === k;
    m.mask.visible = inv.equipment.head === 'diving_mask';
    m.glider.visible = this.gliding;
    m.gliderPack.visible = inv.equipment.back === 'glider' && !this.gliding;
    if (g.state === 'playing' || g.state === 'paused') this.updateHeldMesh(inv.held() ? inv.held().id : null);

    const sp = this.speedH;
    const moveAmt = U.clamp(sp / 6.2, 0, 1.4);
    this.phase += dt * (this.swimming ? 3.2 : sp * 1.75 + 0.0001);
    const ph = this.phase;
    const L = (o, x, y, z, k) => {
      const kk = 1 - Math.exp(-(k || 14) * dt);
      o.rotation.x += (x - o.rotation.x) * kk; o.rotation.y += (y - o.rotation.y) * kk; o.rotation.z += (z - o.rotation.z) * kk;
    };
    let hipY = 0.95, hipRX = 0, torsoRX = 0, torsoRY = 0, headRX = 0;
    let lA = [0, 0, -0.06], rA = [0, 0, 0.06], lE = 0, rE = 0, lL = 0, rL = 0, lK = 0, rK = 0;

    if (this.riding) {
      hipY = 0.55; lL = rL = -1.45; lK = rK = 1.5; lA = [-0.7, 0, -0.1]; rA = [-0.7, 0, 0.1]; lE = rE = -0.6; torsoRX = 0.08;
    } else if (this.lift) {
      lA = [-0.3, 0, -1.2]; rA = [-0.3, 0, 1.2]; lL = -0.3; rL = 0.2; lK = rK = 0.4;
    } else if (this.swimming) {
      hipY = 0.95; hipRX = this.underwater || sp > 1 ? 1.25 : 0.55;
      const s = Math.sin(ph * 1.6);
      lA = [-2.4 + s * 0.9, 0, -0.5 - s * 0.4]; rA = [-2.4 + s * 0.9, 0, 0.5 + s * 0.4]; lE = rE = -0.4;
      lL = Math.sin(ph * 3.2) * 0.5; rL = -Math.sin(ph * 3.2) * 0.5; lK = rK = 0.3;
      headRX = -hipRX * 0.6;
    } else if (this.climbing) {
      const s = Math.sin(ph);
      lA = [-2.8 + s * 0.4, 0, -0.15]; rA = [-2.8 - s * 0.4, 0, 0.15]; lE = rE = -0.5;
      lL = -0.6 - s * 0.4; rL = -0.6 + s * 0.4; lK = rK = 0.9; torsoRX = -0.1;
    } else if (this.gliding) {
      lA = [-0.2, 0, -1.45]; rA = [-0.2, 0, 1.45]; lL = 0.25; rL = 0.35; lK = rK = 0.25; hipRX = 0.55; headRX = -0.45;
    } else if (!this.onGround) {
      const up = this.vel.y > 0;
      lA = [-0.6, 0, -0.5]; rA = [-0.6, 0, 0.5]; lE = rE = -0.4;
      lL = up ? -0.8 : -0.3; rL = up ? 0.1 : 0.2; lK = up ? 1.1 : 0.5; rK = up ? 0.4 : 0.6; torsoRX = 0.05;
    } else {
      const amp = 0.62 * Math.min(1, moveAmt) + (this.sprinting ? 0.22 : 0);
      const s = Math.sin(ph), c = Math.cos(ph);
      lL = -s * amp; rL = s * amp;
      lK = Math.max(0, c) * amp * 1.3 + 0.05; rK = Math.max(0, -c) * amp * 1.3 + 0.05;
      lA = [s * amp * 0.9, 0, -0.06]; rA = [-s * amp * 0.9, 0, 0.06];
      lE = rE = -0.25 - amp * 0.5;
      hipY = 0.95 + Math.abs(c) * 0.06 * moveAmt - (moveAmt > 0.05 ? 0.02 : 0);
      torsoRX = this.sprinting ? 0.28 : moveAmt * 0.06;
      torsoRY = s * amp * 0.12;
      if (moveAmt < 0.05) { // idle breathing
        const b = Math.sin(t * 1.8);
        torsoRX = b * 0.015; lA = [b * 0.03, 0, -0.08 - b * 0.02]; rA = [-b * 0.03, 0, 0.08 + b * 0.02]; lE = rE = -0.12;
      }
      if (this.crouching) {
        hipY -= 0.32; lL += -0.85; rL += -0.85; lK += 1.35; rK += 1.35; torsoRX += 0.42; headRX = -0.3;
        lA[0] -= 0.3; rA[0] -= 0.3;
      }
    }

    // Action overlays (right arm = index 0 in the model, which is screen-right from behind).
    const a = this.action;
    if (a) {
      const k = U.clamp(a.t / a.dur, 0, 1);
      if (a.name === 'swing') {
        const arc = k < 0.35 ? U.lerp(0, -2.6, k / 0.35) : U.lerp(-2.6, 0.5, (k - 0.35) / 0.65);
        rA = [arc, 0, 0.2]; rE = -0.3; torsoRY = k < 0.35 ? -0.35 * (k / 0.35) : U.lerp(-0.35, 0.4, (k - 0.35) / 0.65);
      } else if (a.name === 'gather') {
        const arc = k < 0.45 ? U.lerp(-0.4, -2.4, k / 0.45) : U.lerp(-2.4, -0.2, (k - 0.45) / 0.55);
        rA = [arc, 0, 0.15]; lA = [arc * 0.8, 0, -0.15]; rE = lE = -0.4; torsoRX = 0.18;
      } else if (a.name === 'build') {
        const s = Math.sin(k * Math.PI * 4);
        rA = [-1.6 + s * 0.6, 0, 0.1]; rE = -0.9;
      } else if (a.name === 'interact') {
        rA = [-1.3 * Math.sin(k * Math.PI), 0, 0.1]; rE = -0.2;
      } else if (a.name === 'cast') {
        rA = [k < 0.4 ? U.lerp(-0.5, -2.6, k / 0.4) : U.lerp(-2.6, -1.2, (k - 0.4) / 0.6), 0, 0.1]; rE = -0.2;
      } else if (a.name === 'eat') {
        rA = [-1.7, 0, 0.35]; rE = -1.9; headRX = 0.15;
      }
    } else if (this.fishing) { rA = [-1.1, 0, 0.1]; rE = -0.3; }
    else if (this.heldId && this.onGround && !this.swimming) { rE = Math.min(rE, -0.45); }

    if (this.hurtT > 0) torsoRX -= this.hurtT * 0.6;
    m.hips.position.y = U.damp(m.hips.position.y, hipY, 14, dt);
    L(m.hips, hipRX, 0, 0, 8);
    L(m.torso, torsoRX, torsoRY, 0);
    L(m.neck, headRX, 0, 0);
    // arms[0] is s=-1 (x negative = the character's right side when facing +z).
    L(m.arms[0], rA[0], rA[1], -Math.abs(rA[2]), 18);
    L(m.arms[1], lA[0], lA[1], Math.abs(lA[2]), 18);
    L(m.elbows[0], rE, 0, 0, 18); L(m.elbows[1], lE, 0, 0, 18);
    L(m.legs[0], rL, 0, 0, 18); L(m.legs[1], lL, 0, 0, 18);
    L(m.knees[0], rK, 0, 0, 18); L(m.knees[1], lK, 0, 0, 18);
    // Glide sway / swim roll.
    m.root.position.copy(this.pos);
    m.root.rotation.y = this.yaw;
    if (!this.dead) {
      const tilt = this.gliding ? U.clamp(U.angleDelta(this.yaw, this.camYaw) * 0.6, -0.5, 0.5) : 0;
      m.root.rotation.z = U.damp(m.root.rotation.z, tilt, 4, dt);
    }
    // Wobble harvested nodes in place.
    const gt = this.gatherTarget;
    if (gt && gt.wobble > 0) gt.wobble -= dt;
    m.root.visible = !(this.camDistCur < 1.2);
  }

  /* ------------------------------------------------------------ camera */
  snapCamera() {
    this.camDistCur = this.camDist;
    this.computeCamera(this.camPos, this.camDist);
    const cam = this.game.camera;
    cam.position.copy(this.camPos);
    cam.lookAt(this.camTarget);
  }

  computeCamera(out, dist) {
    const p = this.camPitch;
    const tx = this.pos.x, ty = this.pos.y + (this.crouching ? 1.25 : this.swimming ? 1.1 : 1.65), tz = this.pos.z;
    this.camTarget.set(tx, ty, tz);
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw);
    // Over-the-shoulder offset.
    const rx = -Math.cos(this.camYaw), rz = Math.sin(this.camYaw);
    const sh = U.clamp(dist / 10, 0.15, 0.6) * (this.game.interior && this.game.interior.isDeep ? 0.3 : 0.9);
    this.camTarget.x += rx * sh; this.camTarget.z += rz * sh;
    out.set(this.camTarget.x - fx * Math.cos(p) * dist, ty + Math.sin(p) * dist, this.camTarget.z - fz * Math.cos(p) * dist);
    return out;
  }

  updateCamera(dt) {
    const g = this.game, cam = g.camera;
    let dist = this.camDist;
    if (g.building.active) dist = Math.max(dist, 9);
    if (this.riding) dist = Math.max(dist, 9);
    if (this.gliding) dist = Math.max(dist, 8.5);
    if (g.interior) dist = Math.min(dist, 5.5);
    // Obstruction: march along the camera ray.
    const want = this.computeCamera(this.tmpV, dist);
    const tgt = this.camTarget;
    let allowed = dist;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const x = tgt.x + (want.x - tgt.x) * k, y = tgt.y + (want.y - tgt.y) * k, z = tgt.z + (want.z - tgt.z) * k;
      let blocked = false;
      if (g.interior) {
        if (y > g.interior.floorY + g.interior.H_CEIL - 0.35 || y < g.interior.floorY + 0.3) blocked = true;
      } else if (y < g.world.groundHeight(x, z) + 0.35) blocked = true;
      if (!blocked) {
        const boxes = g.collision.query(x, z, 0.2);
        for (const b of boxes) {
          if (y < b.bottom || y > b.top) continue;
          const dx = x - b.cx, dz = z - b.cz;
          const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
          if (Math.abs(lx) < b.hx + 0.15 && Math.abs(lz) < b.hz + 0.15) { blocked = true; break; }
        }
      }
      if (blocked) { allowed = Math.max(0.6, dist * (i - 1) / steps); break; }
    }
    this.camDistCur = allowed < this.camDistCur ? allowed : U.damp(this.camDistCur, allowed, 4, dt);
    this.computeCamera(this.camPos, this.camDistCur);
    if (!g.interior) {
      const gy = g.world.groundHeight(this.camPos.x, this.camPos.z) + 0.3;
      if (this.camPos.y < gy) this.camPos.y = gy;
    }
    const k = 1 - Math.exp(-dt * 22);
    cam.position.lerp(this.camPos, this.riding || this.lift ? k * 0.7 : k);
    if (cam.position.distanceToSquared(this.camPos) > 400) cam.position.copy(this.camPos);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * (this.shakeT / 0.4);
      cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a; cam.position.z += (Math.random() - 0.5) * a;
      if (this.shakeT <= 0) this.shakeAmp = 0;
    }
    cam.lookAt(tgt);
    const fovT = SETTINGS.fov + (this.sprinting && this.speedH > 7 ? 6 : 0) + (this.gliding ? 8 : 0);
    if (Math.abs(cam.fov - fovT) > 0.05) { cam.fov = U.damp(cam.fov, fovT, 4, dt); cam.updateProjectionMatrix(); }
  }

  serialize() {
    return {
      x: +this.pos.x.toFixed(2), y: +this.pos.y.toFixed(2), z: +this.pos.z.toFixed(2), yaw: +this.yaw.toFixed(3),
      camYaw: +this.camYaw.toFixed(3), camPitch: +this.camPitch.toFixed(3), camDist: this.camDist,
      health: Math.round(this.health), stamina: Math.round(this.stamina),
    };
  }

  restore(d) {
    if (!d) return;
    this.refreshAbilities();
    this.health = U.clamp(d.health || this.maxHealth, 1, this.maxHealth);
    this.stamina = U.clamp(d.stamina || this.maxStamina, 0, this.maxStamina);
    this.camPitch = d.camPitch !== undefined ? d.camPitch : 0.28;
    this.camDist = d.camDist || 6.5;
    this.placeAt(d.x, d.y, d.z, d.yaw);
    this.camYaw = d.camYaw !== undefined ? d.camYaw : d.yaw;
  }
}

const NULL_INPUT = {
  isDown: () => false, wasPressed: () => false, locked: false,
  mouse: { dx: 0, dy: 0, wheel: 0, left: false, right: false, leftPressed: false, rightPressed: false },
};
