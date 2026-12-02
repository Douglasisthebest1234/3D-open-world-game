'use strict';
/* =========================================================================
 * game.js — The heart of Aetherwild.  Owns the renderer, scene, camera and
 * every subsystem; runs the main loop and the state machine (menu,
 * playing, paused); creates, saves and loads worlds; handles interiors,
 * the day/night clock, sleeping, teleporting, respawning and settings.
 * ========================================================================= */

const INTERIOR_LIGHTS = 8;

class Game {
  constructor() {
    initMaterials();
    initBiomes();
    this.container = U.el('game');
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * SETTINGS.renderScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = SETTINGS.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Gentle exposure pull-back so sunlit vertex colours don't clip to neon.
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    this.container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xbcd8f0, 80, 400);
    this.camera = new THREE.PerspectiveCamera(SETTINGS.fov, window.innerWidth / window.innerHeight, 0.1, 6000);
    this.camera.position.set(0, 60, 0);
    this.scene.add(this.camera);

    this.state = 'boot';
    this.seed = 1;
    this.worldName = '';
    this.saveId = null;
    this.worldHours = CONFIG.START_HOUR;
    this.lastSaved = 0;
    this.autosaveTimer = CONFIG.AUTOSAVE_INTERVAL;
    this.biomeTimer = 0;
    this.currentBiome = BIOMES.plains;
    this.interior = null;
    this.interiorReturn = null;
    this.deepEdits = new Map();
    this.spawnPoint = { x: 0, y: 10, z: 0, kind: null };
    this.expectUnlock = false;

    this.collision = new Collision();
    this.interactions = new Interactions();
    this.saves = new SaveSystem();
    this.admin = new AdminTools(this);
    this.input = new Input(this.canvas);
    this.audio = new AudioSystem(this);
    this.sky = new Sky(this);
    this.water = new Water(this);
    this.weather = new Weather(this);
    this.combat = new Combat(this);
    this.wildlife = new Wildlife(this);
    this.building = new Building(this);
    this.vehicles = new Vehicles(this);
    this.inventory = new Inventory(this);
    this.crafting = new Crafting(this);
    this.progression = new Progression(this);
    this.player = new Player(this);
    this.ui = new UI(this);
    this.menu = new Menu(this);

    this.lightPool = [];
    for (let i = 0; i < INTERIOR_LIGHTS; i++) {
      const l = new THREE.PointLight(0xffa050, 0, 16, 2);
      this.scene.add(l);
      this.lightPool.push(l);
    }
    this.lightTimer = 0;

    this.input.onKey = (e) => this.ui.handleKey(e);
    this.input.onLockChange = (locked) => {
      if (!locked && this.state === 'playing' && !this.ui.isOpen && !this.player.dead && !this.expectUnlock) this.pause();
      if (!locked) this.expectUnlock = false;
    };
    this.canvas.addEventListener('click', () => {
      this.audio.init();
      if (this.state === 'playing' && !this.ui.isOpen && !this.input.locked && !this.player.dead) this.capturePointer();
    });
    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('beforeunload', () => { if (this.state === 'playing' || this.state === 'paused') this.saveGame(false, true); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing' && !this.ui.isOpen) this.pause();
    });
    const unlockAudio = () => this.audio.init();
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);

    // Boot into the menu with a flyover of the most recent (or a random) world.
    const latest = this.saves.latest();
    this.createWorld(latest ? latest.seed : U.randomSeed());
    this.enterMenu();
    this.last = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  /* ------------------------------------------------------------ time */
  get hours() { return ((this.worldHours % 24) + 24) % 24; }
  get day() { return Math.floor(this.worldHours / 24) + 1; }
  isNight() { const h = this.hours; return h < 5.6 || h > 20.3; }

  getGround(x, z, y) {
    if (this.interior) {
      const b = this.collision.groundAt(x, z, y, 0.6, 0.2);
      return Math.max(this.interior.floorY, b);
    }
    const h = this.world.groundHeight(x, z);
    const b = this.collision.groundAt(x, z, y, 0.6, 0.2);
    return b > h ? b : h;
  }

  /* ------------------------------------------------------------ pointer */
  capturePointer() { if (this.state === 'playing') this.input.requestLock(); }
  releasePointer() {
    if (this.input.locked) { this.expectUnlock = true; this.input.exitLock(); }
  }

  /* ------------------------------------------------------------ worlds */
  createWorld(seed) {
    seed = seed >>> 0;
    if (this.interior) this.exitInterior(true, true);
    if (this.world) this.world.dispose();
    if (this.landmarks) this.landmarks.dispose();
    this.vehicles.clear();
    this.building.clear();
    this.wildlife.clearAll();
    this.combat.clear();
    this.collision.clear();
    this.interactions.clear();
    this.seed = seed;
    this.terrain = new Terrain(seed);
    this.landmarks = new LandmarkManager(this, this.terrain, seed);
    this.terrain.landmarks = this.landmarks;
    this.world = new World(this, this.terrain, this.landmarks, seed);
    this.inventory = new Inventory(this);
    this.crafting = new Crafting(this);
    this.progression = new Progression(this);
    this.weather.reset(seed);
    this.player.reset();
    this.player.refreshAbilities();
    this.ui.reset();
    this.spawnPoint = { x: 0, y: 10, z: 0, kind: null };
    this.worldHours = CONFIG.START_HOUR;
    this.deepEdits = new Map();
  }

  findSpawn() {
    const T = this.terrain;
    const good = ['plains', 'flower_fields', 'forest', 'cherry_grove'];
    let fallback = null;
    for (let r = 0; r < 2600; r += 20) {
      const n = r === 0 ? 1 : Math.ceil(r * Math.PI * 2 / 40);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const h = T.height(x, z);
        if (h < 2.2 || h > 45) continue;
        if (T.slopeAt(x, z) > 0.28) continue;
        if (this.landmarks.isExcluded(x, z)) continue;
        const b = T.biomeAt(x, z, h);
        if (!fallback) fallback = { x, z, y: h };
        if (good.includes(b.id)) return { x, z, y: h };
      }
    }
    return fallback || { x: 0, z: 0, y: Math.max(T.height(0, 0), 2) };
  }

  newGame(seed, name) {
    this.createWorld(seed);
    this.worldName = name || 'New World';
    this.saveId = this.saves.newId();
    const sp = this.findSpawn();
    this.spawnPoint = { x: sp.x, y: sp.y, z: sp.z, kind: null };
    this.world.forceLoad(sp.x, sp.z, 2);
    const yaw = Math.atan2(-sp.x, -sp.z) || 0;
    this.player.placeAt(sp.x, this.world.groundHeight(sp.x, sp.z), sp.z, yaw);
    this.inventory.add('berries', 4, { silent: true });
    this.inventory.add('bandage', 2, { silent: true });
    this.startPlaying();
    this.ui.banner(this.worldName, `Seed ${this.seed}`, '🌱', 'Explore, gather, build and uncover the legends of Aetherwild');
    this.saveGame(false, true);
  }

  loadGame(id) {
    const d = this.saves.load(id);
    if (!d) { this.ui.toast('That world could not be loaded — the save may be corrupted.', 'warn'); this.menu.render('main'); return; }
    this.createWorld(d.seed);
    this.worldName = d.name || 'World';
    this.saveId = id;
    this.worldHours = d.worldHours || CONFIG.START_HOUR;
    for (const k of d.harvested || []) this.world.harvested.add(k);
    for (const k of d.explored || []) this.world.explored.add(k);
    this.progression.restore(d.progression);
    this.crafting.restore(d.crafting);
    this.inventory.restore(d.inventory);
    this.vehicles.restore(d.vehicle);
    this.deepEdits = restoreDeepEdits(d.deep);
    this.building.restore(d.building);
    this.weather.restore(d.weather);
    this.spawnPoint = d.spawnPoint || this.findSpawn();
    if (!this.spawnPoint.kind) this.spawnPoint.kind = null;
    const p = d.player || { x: this.spawnPoint.x, y: this.spawnPoint.y, z: this.spawnPoint.z, yaw: 0 };
    this.world.forceLoad(p.x, p.z, 2);
    this.player.restore(p);
    const gy = this.getGround(p.x, p.z, p.y + 1);
    if (this.player.pos.y < gy) this.player.pos.y = gy;
    this.ui.waypoint = d.waypoint || null;
    this.lastSaved = Date.now();
    this.startPlaying();
    this.ui.toast(`Welcome back to ${this.worldName}.`, 'good');
  }

  startPlaying() {
    this.state = 'playing';
    this.menu.hide();
    this.ui.closeAll(true);
    this.ui.showHUD(true);
    this.sky.setInterior(false);
    this.autosaveTimer = CONFIG.AUTOSAVE_INTERVAL;
    this.player.model.root.visible = true;
    this.player.refreshAbilities();
    this.updateBiome(true);
    this.ui.inventoryDirty = true;
    this.audio.init();
    this.capturePointer();
  }

  enterMenu() {
    this.state = 'menu';
    this.ui.showHUD(false);
    this.player.model.root.visible = false;
    this.player.light.intensity = 0;
    this.menu.resetFlight(this.seed);
    if (this.player.pos.lengthSq() > 1) { this.menu.fly.x = this.player.pos.x; this.menu.fly.z = this.player.pos.z; }
    this.worldHours = Math.max(this.hours, 0) < 6 || this.hours > 19 ? 8 : this.hours;
    this.menu.show();
  }

  quitToMenu(after) {
    if (this.state === 'playing' || this.state === 'paused') this.saveGame(false, true);
    this.releasePointer();
    this.building.toggle(false);
    if (this.vehicles.active) this.vehicles.clear();
    if (this.interior) this.exitInterior(true, true);
    this.ui.closeAll(true);
    this.ui.setBoss(null);
    this.enterMenu();
    if (after) after();
  }

  serialize() {
    const pl = this.player;
    let pdata = pl.serialize();
    if (this.interior && this.interiorReturn) pdata = Object.assign(pdata, { x: this.interiorReturn.x, y: this.interiorReturn.y, z: this.interiorReturn.z });
    if (pl.dead) pdata = Object.assign(pdata, { x: this.spawnPoint.x, y: this.spawnPoint.y, z: this.spawnPoint.z, health: pl.maxHealth });
    return {
      seed: this.seed, name: this.worldName, worldHours: +this.worldHours.toFixed(3),
      player: pdata, inventory: this.inventory.serialize(), crafting: this.crafting.serialize(),
      progression: this.progression.serialize(), building: this.building.serialize(), weather: this.weather.serialize(),
      vehicle: this.vehicles.serialize(), harvested: Array.from(this.world.harvested), explored: Array.from(this.world.explored),
      spawnPoint: this.spawnPoint, waypoint: this.ui.waypoint, deep: serializeDeepEdits(this.deepEdits),
    };
  }

  saveGame(manual, quiet) {
    if (this.state !== 'playing' && this.state !== 'paused') return false;
    if (!this.saveId) this.saveId = this.saves.newId();
    const P2 = this.progression;
    const meta = {
      name: this.worldName, seed: this.seed, playtime: Math.floor(P2.stats.playtime), day: this.day,
      exploration: +P2.explorationPct().toFixed(2), artifacts: P2.artifacts.size, completed: P2.completed,
    };
    const res = this.saves.save(this.saveId, meta, this.serialize());
    if (res === true) {
      this.lastSaved = Date.now();
      if (manual) this.ui.toast('World saved.', 'good');
      else if (!quiet) this.ui.toast('Autosaved', 'info');
      return true;
    }
    if (!quiet || manual) this.ui.toast(res, 'warn');
    return false;
  }

  pause() {
    if (this.state !== 'playing') return;
    this.releasePointer();
    this.building.toggle(false);
    this.state = 'paused';
    this.ui.openPanel('pause');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.ui.closeAll(true);
    this.capturePointer();
  }

  respawn() {
    this.player.respawn();
    this.capturePointer();
    this.ui.toast('You awaken, rested and whole.', 'info');
  }

  setSpawnPoint(x, y, z, kind) {
    const prev = this.spawnPoint;
    this.spawnPoint = { x, y, z, kind };
    if (!prev || Math.hypot(prev.x - x, prev.z - z) > 1 || prev.kind !== kind) this.ui.toast(`Respawn point set at your ${kind}.`, 'good');
  }

  sleep() {
    const g = this, pl = this.player;
    if (!this.isNight()) { this.ui.toast('You can only sleep at night.', 'info'); return; }
    const danger = this.wildlife.animals.some((a) => !a.dead && !a.npc && (a.sp.type === 'hostile' || a.isBoss) && a.interior === !!g.interior && a.dist < 22);
    if (danger) { this.ui.toast('You cannot sleep with enemies nearby!', 'warn'); return; }
    this.ui.fade(true);
    this.audio.play('sleep');
    setTimeout(() => {
      let h = this.hours;
      const add = h > 12 ? 24 - h + 6.5 : 6.5 - h;
      this.worldHours += add;
      pl.health = pl.maxHealth; pl.stamina = pl.maxStamina;
      this.ui.fade(false);
      this.ui.toast(`You slept soundly. Good morning — Day ${this.day}!`, 'good');
    }, 1300);
  }

  teleport(x, y, z) {
    this.ui.fade(true);
    this.audio.play('portal');
    if (this.vehicles.active) this.vehicles.dismount();
    setTimeout(() => {
      this.world.forceLoad(x, z, 1);
      const gy = this.getGround(x, z, y + 2);
      this.player.placeAt(x, Math.max(gy, y), z);
      this.ui.fade(false);
      this.capturePointer();
    }, 450);
  }

  /* ------------------------------------------------------------ interiors */
  enterInterior(desc, kind) {
    if (this.interior) return;
    if (this.vehicles.active) this.vehicles.dismount();
    this.building.toggle(false);
    const pl = this.player;
    this.interiorReturn = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, yaw: pl.yaw };
    this.ui.fade(true);
    this.audio.play('portal');
    setTimeout(() => {
      this.interior = new Interior(this, desc, kind);
      this.sky.setInterior(true);
      this.setSurfaceVisible(false);
      this.progression.flags.enteredInterior = true;
      const e = this.interior.entry;
      pl.placeAt(e.x, e.y, e.z, 0);
      pl.camYaw = 0;
      pl.snapCamera();
      this.lightTimer = 0;
      this.updateInteriorLights(0);
      this.ui.fade(false);
      this.ui.banner(this.interior.style.name, LANDMARK_TYPES[desc.type] ? LANDMARK_TYPES[desc.type].name : '', '🕯️', 'Find the glowing portal to return to the surface');
      this.progression.check();
    }, 420);
  }

  exitInterior(immediate, silent) {
    if (!this.interior) return;
    const finish = () => {
      if (!this.interior) return;
      this.interior.dispose();
      this.interior = null;
      for (const l of this.lightPool) l.intensity = 0;
      this.sky.setInterior(false);
      this.setSurfaceVisible(true);
      const r = this.interiorReturn;
      if (r && !silent) {
        const bx = r.x - Math.sin(r.yaw) * 3.5, bz = r.z - Math.cos(r.yaw) * 3.5;
        this.world.forceLoad(bx, bz, 1);
        this.player.placeAt(bx, this.getGround(bx, bz, r.y + 2), bz, r.yaw + Math.PI);
      }
      this.ui.fade(false);
    };
    if (immediate) { finish(); return; }
    this.ui.fade(true);
    this.audio.play('portal');
    setTimeout(finish, 420);
  }

  /* The Deep: the mineable block world beneath the surface (see deep.js). */
  enterDeep(x, z) {
    if (this.interior) return;
    if (this.vehicles.active) this.vehicles.dismount();
    this.building.toggle(false);
    const pl = this.player;
    this.interiorReturn = { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z, yaw: pl.yaw };
    this.ui.fade(true);
    this.audio.play('portal');
    setTimeout(() => {
      this.interior = new DeepWorld(this, x, z);
      this.sky.setInterior(true);
      this.setSurfaceVisible(false);
      this.building.root.visible = true; // structures built in the Deep
      this.progression.flags.enteredInterior = true;
      this.progression.flags.enteredDeep = true;
      const e = this.interior.entry;
      pl.placeAt(e.x, e.y, e.z, pl.yaw);
      pl.snapCamera();
      this.lightTimer = 0;
      this.updateInteriorLights(0);
      this.ui.fade(false);
      this.ui.banner('The Deep', 'Beneath the surface', '⛏️', 'Hold F or left-click to mine · right-click to place blocks · use a Mineshaft to climb back up');
      this.progression.check();
    }, 420);
  }

  /* Climb out of the Deep at (x, z); a shaft is set up on the surface for the way back. */
  exitDeep(x, z) {
    if (!this.interior || !this.interior.isDeep) return;
    const gy = this.world.groundHeight(x, z);
    this.interiorReturn = { x, y: gy, z, yaw: this.player.yaw };
    const hasShaft = this.building.structures.some((s) => s.type === 'mineshaft' && s.y > -1000 && Math.hypot(s.x - x, s.z - z) < 8);
    if (!hasShaft && gy > 0.3) this.building.placeFree('mineshaft', x, gy, z, 0);
    this.exitInterior();
  }

  setSurfaceVisible(on) {
    this.world.root.visible = on;
    this.landmarks.root.visible = on;
    this.water.mesh.visible = on;
    this.building.root.visible = on;
  }

  updateInteriorLights(dt) {
    this.lightTimer -= dt;
    if (this.lightTimer > 0) return;
    this.lightTimer = 0.4;
    const it = this.interior;
    if (!it) return;
    const p = this.player.pos;
    const sorted = it.lights.slice().sort((a, b) => U.dist2(a.x, a.z, p.x, p.z) - U.dist2(b.x, b.z, p.x, p.z));
    for (let i = 0; i < this.lightPool.length; i++) {
      const l = this.lightPool[i], s = sorted[i];
      if (!s) { l.intensity = 0; continue; }
      l.position.set(s.x, s.y, s.z);
      l.color.setHex(s.color);
      l.intensity = it.lightIntensity || 1.5;
      l.distance = it.lightDistance || 18;
    }
  }

  /* ------------------------------------------------------------ settings */
  applySettings(key) {
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * SETTINGS.renderScale);
    r.setSize(window.innerWidth, window.innerHeight);
    if (r.shadowMap.enabled !== SETTINGS.shadows || key === 'shadowRes') {
      r.shadowMap.enabled = SETTINGS.shadows;
      this.sky.applyShadowSettings();
      this.scene.traverse((o) => {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; });
      });
    }
    if (key === 'grassDensity' && this.world) {
      for (const c of this.world.chunks.values()) this.world.removeGrass(c);
      this.world.center.cx = NaN;
    }
    this.audio.applyVolumes();
  }

  onResize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  /* ------------------------------------------------------------ loop */
  updateBiome(force) {
    this.biomeTimer -= 1;
    if (!force && this.biomeTimer > 0) return;
    this.biomeTimer = 20;
    const p = this.state === 'menu' ? this.camera.position : this.player.pos;
    if (this.interior) return;
    const h = this.terrain.height(p.x, p.z);
    this.currentBiome = this.terrain.biomeAt(p.x, p.z, h);
    if (this.state === 'playing') this.progression.discoverBiome(this.currentBiome.id);
  }

  updateFog() {
    const fog = this.scene.fog, sky = this.sky, cam = this.camera;
    if (this.interior) {
      fog.color.setHex(this.interior.style.fog);
      fog.near = 3; fog.far = 42;
    } else if (cam.position.y < this.water.waveHeight(cam.position.x, cam.position.z) - 0.1) {
      fog.color.setRGB(0.08, 0.32, 0.42).multiplyScalar(1 - sky.night * 0.7);
      fog.near = 0.5; fog.far = 34;
    } else {
      fog.color.copy(sky.fogColor);
      const far = SETTINGS.viewDistance * CONFIG.CHUNK_SIZE * 0.98 * this.weather.fogFactor;
      fog.far = Math.max(60, far);
      fog.near = fog.far * (this.weather.fogFactor < 0.6 ? 0.05 : 0.3);
    }
    this.renderer.setClearColor(fog.color);
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (!(dt > 0)) dt = 0.016;
    dt = Math.min(dt, 0.05);
    try {
      this.tick(dt);
    } catch (err) {
      console.error(err);
      if (!this.errorShown) { this.errorShown = true; this.ui.toast('An error occurred: ' + err.message, 'warn'); }
    }
    this.renderer.render(this.scene, this.camera);
    this.input.endFrame();
  }

  tick(dt) {
    const st = this.state;
    if (st === 'menu') {
      this.worldHours += dt * 0.04;
      this.menu.update(dt);
      const cam = this.camera.position;
      this.player.pos.set(cam.x, this.terrain.height(cam.x, cam.z), cam.z);
      this.world.update(dt, cam.x, cam.z, this.camera);
      this.landmarks.update(dt, cam.x, cam.z);
      this.wildlife.update(dt);
      this.updateBiome(false);
      this.sky.update(dt, this.hours, this.camera, cam, this.weather);
      this.weather.update(dt, this.camera, this.currentBiome, false);
      this.updateFog();
      this.water.update(dt, this.camera, this.sky, this.scene.fog, this.weather);
      this.ui.update(dt);
      this.audio.update(dt);
      return;
    }
    if (st === 'paused') {
      this.ui.update(dt);
      this.audio.update(dt);
      return;
    }
    if (st !== 'playing') return;
    const pl = this.player;
    this.worldHours += dt * 24 / (SETTINGS.dayLengthMinutes * 60);
    const canAct = this.ui.isOpen ? 'none' : !pl.dead;
    pl.update(dt, this.input, canAct);
    this.building.update(dt);
    this.world.update(dt, pl.pos.x, pl.pos.z, this.camera);
    this.landmarks.update(dt, pl.pos.x, pl.pos.z);
    this.wildlife.update(dt);
    this.combat.update(dt);
    this.progression.update(dt);
    this.updateBiome(false);
    this.sky.update(dt, this.hours, this.camera, pl.pos, this.weather);
    this.weather.update(dt, this.camera, this.currentBiome, !!this.interior);
    this.updateFog();
    this.water.update(dt, this.camera, this.sky, this.scene.fog, this.weather);
    if (this.interior) {
      this.updateInteriorLights(dt);
      if (this.interior.update) this.interior.update(dt);
    }
    this.autosaveTimer -= dt;
    if (this.autosaveTimer <= 0) {
      this.autosaveTimer = CONFIG.AUTOSAVE_INTERVAL;
      if (!pl.dead) this.saveGame(false);
    }
    this.ui.update(dt);
    this.audio.update(dt);
  }
}

window.addEventListener('load', () => {
  if (typeof THREE === 'undefined') {
    const f = document.getElementById('fatal');
    if (f) { f.classList.remove('hidden'); f.querySelector('.msg').textContent = 'Three.js could not be loaded. Please check your internet connection (the 3D engine is loaded from cdnjs.cloudflare.com) and reload the page.'; }
    return;
  }
  try {
    window.game = new Game();
    const l = document.getElementById('boot');
    if (l) l.remove();
  } catch (err) {
    console.error(err);
    const f = document.getElementById('fatal');
    if (f) { f.classList.remove('hidden'); f.querySelector('.msg').textContent = 'Aetherwild failed to start: ' + err.message + '. A browser with WebGL support is required.'; }
  }
});
