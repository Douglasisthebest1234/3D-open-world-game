'use strict';
/* =========================================================================
 * saveSystem.js — World saves in localStorage.  An index lists every saved
 * world (name, seed, playtime, progress); each world's full state lives in
 * its own key so large saves never need to be parsed just to list them.
 * ========================================================================= */

const SAVE_INDEX_KEY = 'aetherwild_saves';
const SAVE_PREFIX = 'aetherwild_save_';
const SAVE_FORMAT = 1;

class SaveSystem {
  constructor() {
    this.available = (() => {
      try { const k = '__aw_test__'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; }
    })();
  }

  list() {
    if (!this.available) return [];
    try {
      const raw = localStorage.getItem(SAVE_INDEX_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter((e) => e && e.id).sort((a, b) => b.updated - a.updated) : [];
    } catch (e) { return []; }
  }

  writeIndex(list) {
    localStorage.setItem(SAVE_INDEX_KEY, JSON.stringify(list));
  }

  newId() { return 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); }

  /* Returns true on success, or an error message string. */
  save(id, meta, data) {
    if (!this.available) return 'Saving is unavailable (browser storage is disabled).';
    const payload = JSON.stringify({ format: SAVE_FORMAT, version: CONFIG.VERSION, data });
    try {
      localStorage.setItem(SAVE_PREFIX + id, payload);
    } catch (e) {
      return 'Not enough storage space to save this world. Delete an old world and try again.';
    }
    const list = this.list().filter((e) => e.id !== id);
    const prev = this.list().find((e) => e.id === id);
    list.push(Object.assign({ id, created: prev ? prev.created : Date.now() }, meta, { updated: Date.now(), size: payload.length }));
    try { this.writeIndex(list); } catch (e) { return 'Could not update the save index.'; }
    return true;
  }

  load(id) {
    if (!this.available) return null;
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + id);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.data) return null;
      return obj.data;
    } catch (e) { return null; }
  }

  remove(id) {
    if (!this.available) return;
    try {
      localStorage.removeItem(SAVE_PREFIX + id);
      this.writeIndex(this.list().filter((e) => e.id !== id));
    } catch (e) { /* ignore */ }
  }

  rename(id, name) {
    const list = this.list();
    const e = list.find((x) => x.id === id);
    if (!e) return;
    e.name = name;
    try { this.writeIndex(list); } catch (err) { /* ignore */ }
  }

  latest() { const l = this.list(); return l.length ? l[0] : null; }
}
