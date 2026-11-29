'use strict';
/* =========================================================================
 * interior.js — Procedurally generated underground spaces (hidden caves,
 * dungeons, abandoned mines and crystal caverns).  Each interior is a grid
 * of rooms connected by corridors, generated from the landmark's seed, with
 * resources, enemies, chests, lore and (sometimes) a boss chamber.
 * ========================================================================= */

const INTERIOR_STYLES = {
  cave: {
    name: 'Hidden Cave', floor: 0x5a544c, wall: 0x6b655c, ceil: 0x45403a, fog: 0x0d0b09,
    nodes: [['rock', 3], ['mushroom_small', 2], ['glowcap', 3], ['iron_ore', 1.5], ['gem_ruby', 0.35], ['gem_emerald', 0.35]],
    enemies: [['cave_bat', 3], ['bear', 0.4]], boss: null, chestTier: 2, torches: false, crystals: false, lore: true,
  },
  dungeon: {
    name: 'Underground Dungeon', floor: 0x5f5a56, wall: 0x77726b, ceil: 0x3f3b38, fog: 0x0a0908,
    nodes: [['rock', 1]], enemies: [['barrow_wight', 3], ['cave_bat', 1]], boss: 'barrow_king', chestTier: 2, torches: true, lore: true, pillars: true,
  },
  mine: {
    name: 'Abandoned Mine', floor: 0x6a5a48, wall: 0x7a7066, ceil: 0x4a4038, fog: 0x0c0a08,
    nodes: [['iron_ore', 4], ['gold_ore', 2], ['rock', 2], ['gem_sapphire', 0.4], ['gem_ruby', 0.3]],
    enemies: [['rockback_beetle', 3], ['cave_bat', 1]], boss: null, chestTier: 2, torches: true, supports: true, lore: false,
  },
  crystal: {
    name: 'Crystal Cave', floor: 0x55597a, wall: 0x676c90, ceil: 0x3c3f5a, fog: 0x080a16,
    nodes: [['crystal_node', 4], ['gem_amethyst', 1.5], ['gem_sapphire', 1], ['crystal_spire', 0.8], ['frost_node', 0.8]],
    enemies: [['crystal_mite', 3]], boss: 'crystal_colossus', chestTier: 3, crystals: true, lore: true,
  },
};

class Interior {
  constructor(game, desc, kind) {
    this.game = game;
    this.desc = desc;
    this.kind = kind;
    this.style = INTERIOR_STYLES[kind] || INTERIOR_STYLES.cave;
    this.owner = 'interior';
    this.id = desc.id;
    this.floorY = CONFIG.INTERIOR_Y;
    this.ox = desc.x; this.oz = desc.z;
    this.CELL = 5;
    this.W = 23;
    this.H_CEIL = 6;
    this.group = new THREE.Group();
    this.nodes = [];
    this.lights = [];
    this.meshes = [];
    this.build();
    game.scene.add(this.group);
  }

  cellCenter(i, j) {
    const C = this.CELL, half = this.W * C / 2;
    return [this.ox - half + (i + 0.5) * C, this.oz - half + (j + 0.5) * C];
  }

  build() {
    const g = this.game, st = this.style, W = this.W, C = this.CELL;
    const rng = new RNG(this.desc.seed ^ 0xabcdef);
    const grid = new Uint8Array(W * W);
    const rooms = [];
    for (let t = 0; t < 60 && rooms.length < 8; t++) {
      const w = rng.int(3, 6), h = rng.int(3, 6);
      const x = rng.int(1, W - w - 1), y = rng.int(1, W - h - 1);
      let ok = true;
      for (const r of rooms) {
        if (x - 1 < r.x + r.w && x + w + 1 > r.x && y - 1 < r.y + r.h && y + h + 1 > r.y) { ok = false; break; }
      }
      if (!ok) continue;
      rooms.push({ x, y, w, h, cx: Math.floor(x + w / 2), cy: Math.floor(y + h / 2) });
    }
    for (const r of rooms) for (let i = r.x; i < r.x + r.w; i++) for (let j = r.y; j < r.y + r.h; j++) grid[j * W + i] = 1;
    const carve = (a, b) => {
      let x = a.cx, y = a.cy;
      const horizFirst = rng.chance(0.5);
      const stepX = () => { while (x !== b.cx) { grid[y * W + x] = 1; x += Math.sign(b.cx - x); } };
      const stepY = () => { while (y !== b.cy) { grid[y * W + x] = 1; y += Math.sign(b.cy - y); } };
      if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
      grid[y * W + x] = 1;
    };
    for (let i = 1; i < rooms.length; i++) carve(rooms[i - 1], rooms[i]);
    if (rooms.length > 3) carve(rooms[0], rooms[rng.int(2, rooms.length - 1)]);
    this.grid = grid;
    this.rooms = rooms;
    const start = rooms[0];
    let far = rooms[rooms.length - 1], fd = 0;
    for (const r of rooms) { const d = (r.cx - start.cx) ** 2 + (r.cy - start.cy) ** 2; if (d > fd) { fd = d; far = r; } }
    this.bossRoom = far;

    const b = new PartBuilder();
    const y0 = this.floorY, HC = this.H_CEIL;
    const open = (i, j) => i >= 0 && j >= 0 && i < W && j < W && grid[j * W + i] === 1;
    const wallOwner = this.owner;
    for (let j = 0; j < W; j++) {
      for (let i = 0; i < W; i++) {
        const [x, z] = this.cellCenter(i, j);
        const lx = x - this.ox, lz = z - this.oz;
        if (open(i, j)) {
          b.add(G.box(C, 0.5, C), st.floor, { x: lx, y: -0.25, z: lz, vary: 0.1 });
          b.add(G.box(C, 0.5, C), st.ceil, { x: lx, y: HC + 0.25, z: lz, vary: 0.1 });
          if (rng.chance(0.12)) b.add(G.dodec(rng.range(0.3, 0.7)), st.wall, { x: lx + rng.range(-1.5, 1.5), z: lz + rng.range(-1.5, 1.5), y: 0.1, jitter: 0.1, sy: 0.6 });
        } else if (open(i - 1, j) || open(i + 1, j) || open(i, j - 1) || open(i, j + 1) || open(i - 1, j - 1) || open(i + 1, j + 1) || open(i - 1, j + 1) || open(i + 1, j - 1)) {
          const jit = kindJitter(this.kind);
          b.add(G.box(C, HC + 1, C), st.wall, { x: lx, y: HC / 2, z: lz, jitter: jit, vary: 0.12, shade: true });
          g.collision.addBox(wallOwner, x, y0 + HC / 2, z, C / 2, HC / 2 + 1, C / 2, 0, { climbable: false, walkable: false });
        }
      }
    }
    // Decorations
    const decorate = (r) => {
      const [cx, cz] = this.cellCenter(r.cx, r.cy);
      const lx = cx - this.ox, lz = cz - this.oz;
      if (st.torches) {
        for (const [di, dj] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          let ti = r.cx, tj = r.cy;
          while (open(ti + di, tj + dj)) { ti += di; tj += dj; }
          const [tx, tz] = this.cellCenter(ti, tj);
          const px = tx - this.ox + di * (C / 2 - 0.3), pz = tz - this.oz + dj * (C / 2 - 0.3);
          b.add(G.box(0.15, 0.6, 0.15), 0x5e4630, { x: px, y: 2.6, z: pz });
          b.add(G.ico(0.2, 0), 0xffa83a, { x: px, y: 3.0, z: pz, glow: true });
          this.lights.push({ x: px + this.ox, y: y0 + 3.0, z: pz + this.oz, color: 0xffa050 });
          break;
        }
      }
      if (st.crystals) {
        for (let k = 0; k < 6; k++) {
          const px = lx + rng.range(-r.w, r.w) * 1.6, pz = lz + rng.range(-r.h, r.h) * 1.6;
          const col = rng.pick([0x6fe6ff, 0xb08cff, 0xff8fe6, 0x8ab8ff]);
          b.add(G.oct(rng.range(0.3, 0.7)), col, { x: px, y: rng.chance(0.5) ? rng.range(0.4, 1.2) : HC - rng.range(0.4, 1.0), z: pz, sy: rng.range(2, 3), rx: rng.range(-0.5, 0.5), glow: true });
        }
        this.lights.push({ x: cx, y: y0 + 3, z: cz, color: 0x8a7dff });
      }
      if (st.supports) {
        for (const s of [-1, 1]) b.add(G.box(0.4, HC, 0.4), 0x6b4a2e, { x: lx + s * 2, y: HC / 2, z: lz });
        b.add(G.box(4.6, 0.4, 0.4), 0x6b4a2e, { x: lx, y: HC - 0.3, z: lz });
        b.add(G.ico(0.25, 0), 0xffc060, { x: lx, y: HC - 0.8, z: lz, glow: true });
        this.lights.push({ x: cx, y: y0 + HC - 1, z: cz, color: 0xffb060 });
      }
      if (st.pillars && r.w >= 4 && r.h >= 4) {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const px = lx + sx * C, pz = lz + sz * C;
          b.add(G.cyl(0.5, 0.6, HC, 8), 0x8a847c, { x: px, y: HC / 2, z: pz });
          g.collision.addBox(wallOwner, px + this.ox, y0 + HC / 2, pz + this.oz, 0.5, HC / 2, 0.5, 0);
        }
      }
      if (!st.torches && !st.crystals && !st.supports) {
        b.add(G.hemi(0.3, 6), 0x38e0ff, { x: lx + 1, y: 0, z: lz + 1, glow: true });
        this.lights.push({ x: cx, y: y0 + 2.5, z: cz, color: 0x6fd8ff });
      }
    };
    rooms.forEach(decorate);

    // Exit portal in start room.
    const [sx, sz] = this.cellCenter(start.cx, start.cy);
    this.entry = { x: sx, y: y0 + 0.1, z: sz + 2 };
    b.add(G.torus(1.3, 0.18, 6, 20), 0x9fe8ff, { x: sx - this.ox, y: 1.6, z: sz - this.oz - 1.5, glow: true });
    b.add(G.cyl(1.4, 1.4, 0.15, 16), 0x9fe8ff, { x: sx - this.ox, y: 0.08, z: sz - this.oz - 1.5, glow: true });
    this.lights.push({ x: sx, y: y0 + 2, z: sz - 1.5, color: 0x9fe8ff });
    g.interactions.add({
      id: 'interior:exit', owner: this.owner, x: sx, y: y0, z: sz - 1.5, r: 2.8, label: 'Return to the Surface', icon: '⬆️',
      action: () => g.exitInterior(),
    });

    const group = b.build(MATS.struct, MATS.structGlow, false);
    group.position.set(this.ox, y0, this.oz);
    this.group.add(group);

    // Resource nodes.
    let nodeIdx = 0;
    const harvested = g.world ? g.world.harvested : new Set();
    rooms.forEach((r, ri) => {
      if (ri === 0) return;
      const n = rng.int(2, 4);
      for (let k = 0; k < n; k++) {
        const ci = rng.int(r.x, r.x + r.w - 1), cj = rng.int(r.y, r.y + r.h - 1);
        const [x, z] = this.cellCenter(ci, cj);
        const type = rng.weighted(st.nodes);
        const key = `int:${this.desc.id}:${nodeIdx++}`;
        if (harvested.has(key)) continue;
        const vt = VEG[type];
        const mesh = new THREE.Mesh(getModel(vt.model, false), MATS[vt.mat] || MATS.stiff);
        const s = rng.range(vt.scale[0], vt.scale[1]);
        const px = x + rng.range(-1.2, 1.2), pz = z + rng.range(-1.2, 1.2);
        mesh.position.set(px, y0 - vt.sink * s, pz);
        mesh.rotation.y = rng.next() * Math.PI * 2;
        mesh.scale.setScalar(s);
        this.group.add(mesh);
        this.nodes.push({ key, vt, x: px, y: y0, z: pz, hp: vt.hp, maxHp: vt.hp, mesh, interior: true, scale: s });
      }
    });

    // Chests and lore.
    let chestN = 0;
    const placeChest = (r, tier) => {
      const ci = rng.int(r.x, r.x + r.w - 1), cj = rng.int(r.y, r.y + r.h - 1);
      const [x, z] = this.cellCenter(ci, cj);
      const id = `chest:${this.desc.id}:in${chestN++}`;
      const base = new THREE.Mesh(FX.chestBase, MATS.struct);
      base.position.set(x, y0, z);
      base.rotation.y = rng.next() * 6.28;
      const lid = new THREE.Mesh(FX.chestLid, MATS.struct);
      lid.position.set(0, 0.6, -0.35);
      base.add(lid);
      this.group.add(base);
      const looted = g.progression.looted.has(id);
      if (looted) lid.rotation.x = -1.9;
      g.interactions.add({
        id, owner: this.owner, x, y: y0, z, r: 2.4, label: 'Open Chest', icon: '🧰', enabled: !looted,
        action: (obj) => { obj.enabled = false; lid.rotation.x = -1.9; g.progression.openChest(id, tier, null); },
      });
    };
    const others = rooms.slice(1);
    rng.shuffle(others);
    others.slice(0, Math.min(3, others.length)).forEach((r) => placeChest(r, st.chestTier));
    placeChest(this.bossRoom, 3);
    if (st.lore && rooms.length > 2) {
      const r = rooms[1];
      const [x, z] = this.cellCenter(r.cx, r.cy);
      const tab = new PartBuilder();
      addLoreTablet(tab, 0, 0, rng.next() * 6, { stone: 0x8f8a80 });
      const tg = tab.build(MATS.struct, MATS.structGlow, false);
      tg.position.set(x + 1.5, y0, z);
      this.group.add(tg);
      const loreId = `lore:${this.desc.id}:in`;
      g.interactions.add({ id: loreId, owner: this.owner, x: x + 1.5, y: y0, z: z + 0.9, r: 2.6, label: 'Read Inscription', icon: '📜', action: () => g.progression.readLore(loreId, this.desc) });
    }

    // Creatures.
    rooms.forEach((r, ri) => {
      if (ri === 0) return;
      const n = r === this.bossRoom && st.boss ? 0 : rng.int(0, 2);
      for (let k = 0; k < n; k++) {
        const [x, z] = this.cellCenter(rng.int(r.x, r.x + r.w - 1), rng.int(r.y, r.y + r.h - 1));
        g.wildlife.spawnAt(rng.weighted(st.enemies), x, y0, z, { owner: this.owner, interior: true });
      }
    });
    if (st.boss) {
      const key = `boss:${this.desc.id}`;
      if (!g.progression.defeated.has(key)) {
        const [x, z] = this.cellCenter(this.bossRoom.cx, this.bossRoom.cy);
        g.wildlife.spawnBoss(st.boss, x, y0, z, key, this.owner, true);
      }
    }
  }

  floorAt(x, z) {
    return this.floorY;
  }

  dispose() {
    const g = this.game;
    g.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.isMesh && o.geometry && !MODEL_CACHE_HAS(o.geometry) && o.geometry !== FX.chestBase && o.geometry !== FX.chestLid) o.geometry.dispose();
    });
    g.collision.removeOwner(this.owner);
    g.interactions.removeOwner(this.owner);
    g.wildlife.removeOwner(this.owner);
  }
}

function kindJitter(kind) { return kind === 'dungeon' ? 0.05 : 0.6; }

function MODEL_CACHE_HAS(geo) {
  for (const g of MODEL_CACHE.values()) if (g === geo) return true;
  return false;
}
