'use strict';
/* =========================================================================
 * combat.js — Projectiles for magic staffs and boss attacks, plus impact
 * bursts.  Melee hits are resolved directly by the player and wildlife.
 * ========================================================================= */

const PROJECTILE_STYLES = {
  fire:    { color: 0xff6a1a, core: 0xffd070, size: 0.55 },
  thorn:   { color: 0x6aa83a, core: 0xc8f080, size: 0.32 },
  star:    { color: 0xfff2a0, core: 0xffffff, size: 0.45 },
  ice:     { color: 0x9fe8ff, core: 0xffffff, size: 0.42 },
  crystal: { color: 0xb08cff, core: 0xf0e0ff, size: 0.42 },
  spark:   { color: 0x7af5ff, core: 0xffffff, size: 0.36 },
  dust:    { color: 0x8a7a66, core: 0xd8ccb8, size: 0.34 },
};

class Combat {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.bursts = [];
    this.geo = new THREE.IcosahedronGeometry(1, 1);
    this.mats = {};
    for (const [k, s] of Object.entries(PROJECTILE_STYLES)) {
      this.mats[k] = new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      this.mats[k + '_core'] = new THREE.MeshBasicMaterial({ color: s.core });
    }
    this.root = new THREE.Group();
    game.scene.add(this.root);
  }

  spawnProjectile(o) {
    const st = PROJECTILE_STYLES[o.kind] || PROJECTILE_STYLES.spark;
    const dir = new THREE.Vector3(o.tx - o.x, o.ty - o.y, o.tz - o.z).normalize();
    const mesh = new THREE.Mesh(this.geo, this.mats[o.kind]);
    mesh.scale.setScalar(st.size);
    const core = new THREE.Mesh(this.geo, this.mats[o.kind + '_core']);
    core.scale.setScalar(0.45);
    mesh.add(core);
    mesh.position.set(o.x, o.y, o.z);
    this.root.add(mesh);
    this.list.push({ mesh, vel: dir.multiplyScalar(o.speed || 20), dmg: o.dmg || 10, enemy: !!o.enemy, life: o.life || 4, kind: o.kind, source: o.source || 'magic' });
    if (!o.enemy) this.game.audio.play('magic');
    else this.game.audio.play('enemyCast', { volume: 0.5 });
  }

  burst(x, y, z, kind) {
    const st = PROJECTILE_STYLES[kind] || PROJECTILE_STYLES.spark;
    const m = new THREE.Mesh(this.geo, this.mats[kind]);
    m.position.set(x, y, z);
    m.scale.setScalar(st.size);
    this.root.add(m);
    this.bursts.push({ m, t: 0.35, s: st.size });
  }

  update(dt) {
    const g = this.game, pl = g.player;
    for (const p of this.list) {
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6; p.mesh.rotation.y += dt * 4;
      const pos = p.mesh.position;
      let hit = false;
      if (p.enemy) {
        const dx = pos.x - pl.pos.x, dy = pos.y - (pl.pos.y + 1), dz = pos.z - pl.pos.z;
        if (dx * dx + dy * dy + dz * dz < 1.0 && !pl.dead) { pl.takeDamage(p.dmg, p.source); hit = true; }
      } else {
        for (const a of g.wildlife.animals) {
          if (a.dead || a.npc || a.interior !== !!g.interior) continue;
          const r = a.isBoss ? 2.4 : 1.1;
          const dx = pos.x - a.pos.x, dy = pos.y - (a.pos.y + (a.isBoss ? 3 : 0.8)), dz = pos.z - a.pos.z;
          if (dx * dx + dz * dz < r * r && Math.abs(dy) < (a.isBoss ? 4 : 1.6)) {
            g.wildlife.damage(a, p.dmg, pos.x - p.vel.x, pos.z - p.vel.z);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        const gy = g.getGround(pos.x, pos.z, pos.y + 0.5);
        if (pos.y < gy) hit = true;
        if (g.interior && (pos.y > g.interior.floorY + g.interior.H_CEIL)) hit = true;
        if (g.collision.query(pos.x, pos.z, 0.2).some((b) => pos.y > b.bottom && pos.y < b.top && Math.abs((pos.x - b.cx) * b.c - (pos.z - b.cz) * b.s) < b.hx && Math.abs((pos.x - b.cx) * b.s + (pos.z - b.cz) * b.c) < b.hz)) hit = true;
      }
      if (hit || p.life <= 0) {
        p.dead = true;
        this.root.remove(p.mesh);
        if (hit) this.burst(pos.x, pos.y, pos.z, p.kind);
      }
    }
    this.list = this.list.filter((p) => !p.dead);
    for (const b of this.bursts) {
      b.t -= dt;
      b.m.scale.setScalar(b.s * (1 + (0.35 - b.t) * 8));
      if (b.t <= 0) { this.root.remove(b.m); b.dead = true; }
    }
    this.bursts = this.bursts.filter((b) => !b.dead);
  }

  clear() {
    for (const p of this.list) this.root.remove(p.mesh);
    for (const b of this.bursts) this.root.remove(b.m);
    this.list = []; this.bursts = [];
  }
}
