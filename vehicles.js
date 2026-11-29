'use strict';
/* =========================================================================
 * vehicles.js — Rideable craft.  The Wooden Boat sails on water; the Aether
 * Skiff hovers over land and sea alike.  Deploy one from the inventory,
 * steer with W/A/S/D, and press E to disembark (the craft returns to your
 * pack).
 * ========================================================================= */

const VEHICLE_TYPES = {
  boat: { name: 'Wooden Boat', item: 'boat', speed: 13, accel: 5, turn: 1.4, water: true, seat: 0.55 },
  skiff: { name: 'Aether Skiff', item: 'skiff', speed: 26, accel: 9, turn: 1.9, water: false, hover: 1.6, seat: 0.75 },
};

function buildBoatModel() {
  const b = new PartBuilder();
  const w = 0x8a5a34, dark = 0x5e3e24;
  b.add(G.box(1.6, 0.5, 4.2), w, { y: 0.25 });
  b.add(G.box(1.2, 0.4, 1.2), w, { y: 0.2, z: 2.3, ry: Math.PI / 4, sx: 0.8 });
  for (const s of [-1, 1]) b.add(G.box(0.12, 0.45, 4.4), dark, { x: s * 0.82, y: 0.6 });
  b.add(G.box(1.5, 0.08, 0.5), dark, { y: 0.5, z: -0.6 });
  b.add(G.box(1.5, 0.08, 0.4), dark, { y: 0.5, z: 1.0 });
  b.add(G.cyl(0.06, 0.06, 3.2, 5), dark, { y: 2.0, z: 0.5 });
  b.add(G.box(0.04, 2.0, 1.5), 0xf4ecd8, { y: 2.2, z: 0.0, ry: 0.2 });
  b.add(G.box(0.6, 0.1, 0.1), dark, { x: 0.9, y: 0.6, z: -1.8, rz: 0.5 });
  return b.build();
}

function buildSkiffModel() {
  const b = new PartBuilder();
  b.add(G.box(1.8, 0.35, 3.8), 0x8a8aa8, { y: 0.2 });
  b.add(G.cone(0.95, 1.6, 4), 0x8a8aa8, { y: 0.2, z: 2.6, rx: Math.PI / 2, ry: Math.PI / 4, sx: 0.95, sz: 0.4 });
  b.add(G.box(1.6, 0.5, 0.8), 0x6a6a88, { y: 0.55, z: -1.4 });
  b.add(G.box(1.2, 0.05, 0.6), 0xbfe8ff, { y: 1.0, z: 0.7, rx: -0.6 });
  for (const s of [-1, 1]) {
    b.add(G.box(1.4, 0.08, 1.4), 0xb0b4d0, { x: s * 1.5, y: 0.3, z: -0.4 });
    b.add(G.oct(0.32), 0x7af5ff, { x: s * 1.5, y: -0.05, z: -0.4, sy: 1.6, glow: true });
  }
  b.add(G.oct(0.4), 0x7af5ff, { y: -0.2, z: 0.8, sy: 1.5, glow: true });
  b.add(G.box(0.5, 0.2, 0.2), 0x9fe8ff, { y: 0.4, z: -2.0, glow: true });
  return b.build();
}

class Vehicles {
  constructor(game) {
    this.game = game;
    this.active = null;
    this.models = {};
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.tmpRes = { hit: false };
  }

  model(type) {
    if (!this.models[type]) this.models[type] = type === 'boat' ? buildBoatModel() : buildSkiffModel();
    return this.models[type];
  }

  deploy(type, slotIndex) {
    const g = this.game, pl = g.player, def = VEHICLE_TYPES[type];
    if (!def) return false;
    if (this.active) { g.ui.toast('You are already riding.', 'info'); return false; }
    if (g.interior) { g.ui.toast('There is no room for that down here.', 'warn'); return false; }
    let x = pl.pos.x, z = pl.pos.z;
    if (def.water) {
      // Find water within a few metres.
      let found = null;
      if (g.world.groundHeight(x, z) < -0.4) found = [x, z];
      for (let r = 2; r <= 8 && !found; r += 2) {
        for (let a = 0; a < 12; a++) {
          const tx = x + Math.cos(a * 0.524) * r, tz = z + Math.sin(a * 0.524) * r;
          if (g.world.groundHeight(tx, tz) < -0.6) { found = [tx, tz]; break; }
        }
      }
      if (!found) { g.ui.toast('Stand at the water\'s edge to launch the boat.', 'warn'); return false; }
      [x, z] = found;
    }
    const s = g.inventory.slots[slotIndex];
    if (!s || s.id !== def.item) return false;
    s.n--;
    if (s.n <= 0) g.inventory.slots[slotIndex] = null;
    g.inventory.changed();
    const mesh = this.model(type);
    this.root.add(mesh);
    this.active = { type, def, mesh, speed: 0, yaw: pl.yaw, x, z, y: def.water ? 0 : pl.pos.y, bob: 0 };
    mesh.position.set(x, this.active.y, z);
    pl.mount(this.active);
    g.audio.play(type === 'boat' ? 'splash' : 'magic');
    g.ui.toast(`Riding the ${def.name}. W/S throttle · A/D steer · E to disembark`, 'info');
    g.ui.closeAllPanels();
    return true;
  }

  dismount() {
    const g = this.game, v = this.active;
    if (!v) return;
    this.root.remove(v.mesh);
    this.active = null;
    g.inventory.add(v.def.item, 1, { silent: true });
    // Step off to the side, preferring land.
    let bx = v.x, bz = v.z, best = -Infinity;
    for (let a = 0; a < 8; a++) {
      const tx = v.x + Math.cos(a * 0.785) * 2.5, tz = v.z + Math.sin(a * 0.785) * 2.5;
      const h = g.world.groundHeight(tx, tz);
      if (h > best) { best = h; bx = tx; bz = tz; }
    }
    g.player.dismount(bx, Math.max(best, v.y), bz);
    g.ui.toast(`${v.def.name} returned to your pack.`, 'info');
  }

  /* Drives the player while mounted; returns true when the player is riding. */
  update(dt, input) {
    const v = this.active;
    if (!v) return false;
    const g = this.game, def = v.def, pl = g.player;
    const fwd = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
    const turn = (input.isDown('KeyA') ? 1 : 0) - (input.isDown('KeyD') ? 1 : 0);
    const boost = input.isDown('ShiftLeft') || input.isDown('ShiftRight') ? 1.35 : 1;
    const target = fwd * def.speed * boost * (fwd < 0 ? 0.4 : 1);
    v.speed = U.damp(v.speed, target, fwd ? def.accel * 0.3 : 1.2, dt);
    v.yaw += turn * def.turn * dt * U.clamp(Math.abs(v.speed) / 4 + 0.35, 0, 1.2);
    const nx = v.x + Math.sin(v.yaw) * v.speed * dt, nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    if (def.water) {
      const h = g.world.groundHeight(nx, nz);
      if (h < -0.35) { v.x = nx; v.z = nz; }
      else { v.speed *= -0.25; g.audio.play('boat', { volume: 0.5 }); }
      v.bob += dt;
      v.y = g.water.waveHeight(v.x, v.z) - 0.15;
    } else {
      const h = Math.max(g.world.groundHeight(nx, nz), 0);
      const cur = Math.max(g.world.groundHeight(v.x, v.z), 0);
      if (h - cur > 6) v.speed *= 0.3;
      v.x = nx; v.z = nz;
      const pos = this.tmpPos || (this.tmpPos = new THREE.Vector3());
      pos.set(v.x, v.y, v.z);
      g.collision.resolve(pos, 1.4, 1.5, 0.8, this.tmpRes);
      v.x = pos.x; v.z = pos.z;
      let gy = Math.max(g.world.groundHeight(v.x, v.z), g.water.waveHeight(v.x, v.z));
      const b = g.collision.groundAt(v.x, v.z, v.y + 1, 1, 1);
      if (b > gy) gy = b;
      v.bob += dt * 2;
      v.y = U.damp(v.y, gy + def.hover + Math.sin(v.bob) * 0.12, 5, dt);
    }
    v.mesh.position.set(v.x, v.y, v.z);
    v.mesh.rotation.set(Math.sin(v.bob * 1.3) * 0.03, v.yaw, -turn * U.clamp(v.speed / def.speed, -1, 1) * 0.12 + Math.sin(v.bob) * 0.03);
    const dist = Math.abs(v.speed) * dt;
    g.progression.stats.distance += dist;
    g.progression.stats.distanceSailed += dist;
    pl.ride(v, dt);
    return true;
  }

  serialize() { return this.active ? this.active.type : null; }

  /* A saved mounted vehicle is returned to the inventory on load. */
  restore(type) {
    if (type && VEHICLE_TYPES[type]) this.game.inventory.add(VEHICLE_TYPES[type].item, 1, { silent: true });
  }

  clear() {
    if (this.active) this.root.remove(this.active.mesh);
    this.active = null;
  }
}
