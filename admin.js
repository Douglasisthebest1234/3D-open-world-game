'use strict';
/* =========================================================================
 * admin.js — Password-locked admin tools (Settings → Admin).  The password
 * is stored only as a hash so it isn't readable in the source.  This is a
 * convenience lock for a single-player browser game, not real security.
 * ========================================================================= */

const ADMIN_HASH = '18igcxb7rt9';
const ADMIN_KEY = 'aetherwild_admin';

function adminHash(str, seed = 0x41e7) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const ADMIN_TIMES = [['🌅 Dawn', 6], ['☀️ Noon', 12], ['🌇 Dusk', 18.5], ['🌙 Midnight', 0]];

class AdminTools {
  constructor(game) {
    this.game = game;
    this.unlocked = false;
    try { this.unlocked = localStorage.getItem(ADMIN_KEY) === ADMIN_HASH; } catch (e) { /* storage blocked */ }
    // Cheats reset every session so a world never starts in god mode by surprise.
    this.god = false;
    this.infiniteStamina = false;
    this.fly = false;
    this.revealMap = false;
    this.speed = 1;
  }

  tryUnlock(pw) {
    if (adminHash(String(pw || '')) !== ADMIN_HASH) return false;
    this.unlocked = true;
    try { localStorage.setItem(ADMIN_KEY, ADMIN_HASH); } catch (e) { /* storage blocked */ }
    return true;
  }

  lock() {
    this.unlocked = false;
    this.god = this.infiniteStamina = this.fly = this.revealMap = false;
    this.speed = 1;
    try { localStorage.removeItem(ADMIN_KEY); } catch (e) { /* storage blocked */ }
  }

  setFlag(key, v) {
    if (!this.unlocked) return;
    if (key === 'speed') this.speed = U.clamp(+v || 1, 1, 5);
    else if (['god', 'infiniteStamina', 'fly', 'revealMap'].includes(key)) this[key] = !!v;
    if (key === 'fly' && !v) this.game.player.fallPeak = null; // no fall damage when landing from flight
  }

  /* One-shot actions; returns a message for a toast. */
  run(action, arg, arg2) {
    if (!this.unlocked) return null;
    const g = this.game, pl = g.player, inv = g.inventory;
    switch (action) {
      case 'heal':
        pl.health = pl.maxHealth; pl.stamina = pl.maxStamina; pl.oxygen = pl.maxOxygen;
        return 'Health, stamina and breath restored.';
      case 'give': {
        if (!ITEMS[arg]) return null;
        const n = U.clamp(Math.floor(+arg2 || 1), 1, 999);
        const added = inv.add(arg, n, { silent: true });
        return added ? `Gave ${added} × ${ITEMS[arg].name}.` : 'Inventory full.';
      }
      case 'resources': {
        let total = 0;
        for (const id in ITEMS) if (ITEMS[id].cat === 'resource') total += inv.add(id, 30, { silent: true });
        return total ? `Added ${total} resources.` : 'Inventory full.';
      }
      case 'kp':
        g.progression.addKP(25, 'Admin');
        return '+25 knowledge points.';
      case 'techall': {
        let n = 0;
        for (const id of TECH_IDS) {
          if (g.crafting.unlocked.has(id)) continue;
          g.crafting.unlocked.add(id);
          g.progression.onTechUnlocked(id);
          n++;
        }
        pl.refreshAbilities();
        return n ? `Unlocked ${n} technologies.` : 'Everything is already unlocked.';
      }
      case 'time': {
        const h = +arg;
        const base = Math.floor(g.worldHours / 24) * 24;
        g.worldHours = base + h + (h < g.hours ? 24 : 0); // always move forward in time
        return `Time set to ${String(Math.floor(h)).padStart(2, '0')}:${h % 1 ? '30' : '00'}.`;
      }
      case 'weather':
        if (!WEATHER_TYPES[arg]) return null;
        g.weather.forceType(arg);
        return `Weather: ${WEATHER_TYPES[arg].name}.`;
      case 'waypoint': {
        const w = g.ui.waypoint;
        if (!w) return 'Set a waypoint on the map (M) first.';
        if (g.interior) g.exitInterior(true, true);
        g.resume();
        g.teleport(w.x, g.terrain.height(w.x, w.z), w.z);
        return 'Teleported to waypoint.';
      }
      case 'spawn': {
        const s = g.spawnPoint;
        if (g.interior) g.exitInterior(true, true);
        g.resume();
        g.teleport(s.x, s.y, s.z);
        return 'Teleported to spawn.';
      }
      default: return null;
    }
  }
}
