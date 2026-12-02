'use strict';
/* =========================================================================
 * ui.js — Every piece of interface: the HUD (vitals, hotbar, compass,
 * minimap, world info, objectives, prompts, toasts, banners, boss bar),
 * the inventory / crafting / technology / build panels, the world map,
 * the journal (objectives, discoveries, lore, achievements, statistics),
 * pause and settings menus, NPC dialogue and trading, portals, the death
 * screen and the completion screen.
 * ========================================================================= */

const MERCHANT_STOCK = [
  ['bread', 5], ['healing_potion', 25], ['stamina_potion', 20], ['seeds', 3], ['iron_ingot', 12], ['charcoal', 2],
  ['crystal_shard', 30], ['fishing_rod', 15], ['bandage', 6], ['glowcap', 6],
];
const MERCHANT_BUYS = {
  ruby: 15, sapphire: 15, emerald: 15, amethyst: 18, diamond: 60, pearl: 12, jeweled_goblet: 60, ancient_relic: 80, star_fragment: 40,
  hide: 3, shell: 2, obsidian: 8, gold_ingot: 20, ember_stone: 14, frost_essence: 12, prismatic_crystal: 45, moonpetal: 10,
};
const VILLAGER_LINES = [
  'Lovely spring we\'re having. The cherry trees are in full bloom!',
  'Watch out for wolves after dark — they get bold when the moon is up.',
  'If you find yourself lost, climb something tall and look for smoke or lighthouses.',
  'Crouch if you want to get close to the deer. They spook easily.',
  'Build a bed and you can sleep through the night. Wakes you right up at dawn.',
  'They say the stone circles come alive under the stars.',
  'Keep a campfire near your home. Nothing beats a warm meal.',
  'My grandmother swore she saw an island floating in the clouds once.',
  'Ore runs deep in the old mines. You will want a stone pickaxe at least.',
];

const COMPASS_DIRS = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];

function headingOf(dx, dz) { return Math.atan2(dx, -dz); }
function dirWord(rad) {
  const d = ((rad * 180 / Math.PI) % 360 + 360) % 360;
  return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(d / 45) % 8];
}
function itemIcon(id, cls) {
  const d = ITEMS[id];
  if (!d) return '';
  const tint = d.tint ? ` style="--tint:${d.tint}"` : '';
  return `<span class="ico${d.tint ? ' tinted' : ''}${cls ? ' ' + cls : ''}"${tint}>${d.icon}</span>`;
}

class UI {
  constructor(game) {
    this.game = game;
    this.root = U.el('ui');
    this.inventoryDirty = true;
    this.modal = null;
    this.tab = {};
    this.toasts = [];
    this.banners = [];
    this.bannerT = 0;
    this.floats = [];
    this.boss = null;
    this.infoTimer = 0;
    this.mapTimer = 0;
    this.chunkCanvas = new Map();
    this.selectedSlot = null;
    this.craftCat = 'All';
    this.journalSub = 'biomes';
    this.waypoint = null;
    this.mapView = { x: 0, z: 0, scale: 0.5 };
    this.fps = { frames: 0, t: 0, v: 0 };
    this.build();
  }

  /* ================================================================ DOM */
  build() {
    this.root.innerHTML = `
      <div id="hud" class="hidden">
        <div id="compass"><div id="compass-strip"></div><div id="compass-needle"></div><div id="compass-heading"></div></div>
        <div id="boss-bar" class="hidden"><div class="boss-name"></div><div class="bar"><div class="fill"></div></div></div>
        <div id="minimap-wrap">
          <canvas id="minimap" width="200" height="200"></canvas>
          <div id="world-info">
            <div class="row"><span id="info-time"></span><span id="info-day"></span></div>
            <div class="row"><span id="info-weather"></span></div>
            <div class="row"><span id="info-biome"></span></div>
            <div class="row small"><span id="info-coords"></span></div>
          </div>
        </div>
        <div id="tracker"></div>
        <div id="toasts"></div>
        <div id="banner" class="hidden"><div class="b-icon"></div><div class="b-title"></div><div class="b-sub"></div><div class="b-extra"></div></div>
        <div id="crosshair"></div>
        <div id="prompt" class="hidden"></div>
        <div id="gather-bar" class="hidden"><div class="fill"></div></div>
        <div id="vitals">
          <div class="vital" id="v-health"><span class="vi">❤️</span><div class="bar"><div class="fill"></div><div class="lbl"></div></div></div>
          <div class="vital" id="v-stamina"><span class="vi">⚡</span><div class="bar"><div class="fill"></div></div></div>
          <div class="vital hidden" id="v-oxygen"><span class="vi">🫧</span><div class="bar"><div class="fill"></div></div></div>
        </div>
        <div id="hotbar"></div>
        <div id="held-name"></div>
        <div id="build-hint" class="hidden"></div>
        <div id="kp-pill" title="Knowledge Points — spend them in the Technology tab">💡 <span></span></div>
        <div id="click-hint" class="hidden">Click to capture the mouse · or drag to look around</div>
        <div id="fps" class="hidden"></div>
        <div id="float-layer"></div>
      </div>
      <div id="overlay-water" class="hidden"></div>
      <div id="overlay-damage"></div>
      <div id="overlay-fade"></div>
      <div id="panel" class="hidden"><div class="panel-inner"></div></div>
      <div id="dialog" class="hidden"><div class="dialog-inner"></div></div>
      <div id="tooltip" class="hidden"></div>
    `;
    this.$ = (s) => this.root.querySelector(s);
    this.hud = this.$('#hud');
    this.panel = this.$('#panel');
    this.panelInner = this.$('.panel-inner');
    this.dialog = this.$('#dialog');
    this.dialogInner = this.$('.dialog-inner');
    this.tooltip = this.$('#tooltip');
    this.minimap = this.$('#minimap');
    this.mctx = this.minimap.getContext('2d');
    this.compassStrip = this.$('#compass-strip');
    this.floatLayer = this.$('#float-layer');
    // Compass ticks.
    let html = '';
    for (let d = 0; d < 360; d += 15) {
      const c = COMPASS_DIRS.find((x) => x[1] === d);
      html += `<div class="ctick${c ? ' major' : ''}" data-deg="${d}">${c ? c[0] : ''}</div>`;
    }
    this.compassStrip.innerHTML = html + '<div id="compass-markers"></div>';
    this.compassTicks = Array.from(this.compassStrip.querySelectorAll('.ctick'));
    this.compassMarkers = this.$('#compass-markers');

    // Delegated events.
    this.panel.addEventListener('click', (e) => this.onPanelClick(e));
    this.panel.addEventListener('dblclick', (e) => this.onPanelDblClick(e));
    this.panel.addEventListener('input', (e) => this.onPanelInput(e));
    this.panel.addEventListener('change', (e) => this.onPanelInput(e));
    this.panel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('admin-pw')) { const b = this.panel.querySelector('[data-act="adminunlock"]'); if (b) b.click(); }
    });
    this.panel.addEventListener('mouseover', (e) => this.onHover(e));
    this.panel.addEventListener('mouseout', (e) => { if (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('[data-tip]')) this.tooltip.classList.add('hidden'); });
    this.panel.addEventListener('mousemove', (e) => this.moveTooltip(e));
    this.panel.addEventListener('dragstart', (e) => {
      const s = e.target.closest('[data-slot]');
      if (s) { e.dataTransfer.setData('text/plain', s.dataset.slot); e.dataTransfer.effectAllowed = 'move'; }
    });
    this.panel.addEventListener('dragover', (e) => { if (e.target.closest('[data-slot],[data-eq]')) e.preventDefault(); });
    this.panel.addEventListener('drop', (e) => {
      e.preventDefault();
      const from = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (isNaN(from)) return;
      const to = e.target.closest('[data-slot]');
      const eq = e.target.closest('[data-eq]');
      const inv = this.game.inventory;
      if (to) { inv.swap(from, parseInt(to.dataset.slot, 10)); this.selectedSlot = parseInt(to.dataset.slot, 10); }
      else if (eq) inv.equipFromSlot(from);
      this.renderPanel();
    });
    this.dialog.addEventListener('click', (e) => this.onDialogClick(e));
    this.dialog.addEventListener('mouseover', (e) => this.onHover(e));
    this.dialog.addEventListener('mousemove', (e) => this.moveTooltip(e));
    this.dialog.addEventListener('mouseout', () => this.tooltip.classList.add('hidden'));
    this.$('#hotbar').addEventListener('click', (e) => {
      const s = e.target.closest('[data-hb]');
      if (s) { this.game.inventory.selected = parseInt(s.dataset.hb, 10); this.game.inventory.changed(); }
    });
    // World-map interaction.
    this.mapDrag = null;
  }

  showHUD(on) { this.hud.classList.toggle('hidden', !on); }

  reset() {
    this.closeAll();
    this.toasts.forEach((t) => t.el.remove());
    this.toasts = [];
    this.banners = []; this.bannerT = 0; this.$('#banner').classList.add('hidden');
    this.floats.forEach((f) => f.el.remove());
    this.floats = [];
    this.boss = null;
    this.waypoint = null;
    this.chunkCanvas.clear();
    this.inventoryDirty = true;
    this.$('#overlay-fade').classList.remove('on');
  }

  /* ================================================================ notifications */
  toast(msg, type) {
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.innerHTML = U.escape(msg);
    this.$('#toasts').appendChild(el);
    const t = { el, t: type === 'legend' ? 7 : 4.5 };
    this.toasts.push(t);
    while (this.toasts.length > 6) { const o = this.toasts.shift(); o.el.remove(); }
  }

  pickup(id, n) {
    const d = ITEMS[id];
    if (!d) return;
    // Merge with a recent pickup toast for the same item.
    const recent = this.toasts.find((t) => t.item === id && t.t > 2.5);
    if (recent) {
      recent.n += n; recent.t = 4;
      recent.el.innerHTML = `${itemIcon(id)} <b>+${recent.n}</b> ${U.escape(d.name)}`;
      return;
    }
    const el = document.createElement('div');
    el.className = 'toast pickup' + (d.cat === 'artifact' ? ' legend' : '');
    el.innerHTML = `${itemIcon(id)} <b>+${n}</b> ${U.escape(d.name)}`;
    this.$('#toasts').appendChild(el);
    this.toasts.push({ el, t: 4, item: id, n });
    while (this.toasts.length > 6) { const o = this.toasts.shift(); o.el.remove(); }
    this.game.audio.play('pickup', { volume: 0.6 });
  }

  banner(title, sub, icon, extra) {
    this.banners.push({ title, sub, icon: icon || '✨', extra: extra || '' });
  }

  achievement(a) {
    this.banner('Achievement Unlocked', `${a.icon} ${a.name}`, '🏆', a.desc);
  }

  floatKP(n, why) {
    const el = document.createElement('div');
    el.className = 'kp-float';
    el.textContent = `+${n} 💡 ${why}`;
    this.$('#hud').appendChild(el);
    setTimeout(() => el.remove(), 1800);
  }

  floatText(text, x, y, z, color) {
    if (this.floats.length > 30) { const o = this.floats.shift(); o.el.remove(); }
    const el = document.createElement('div');
    el.className = 'float-text';
    el.textContent = text;
    el.style.color = color || '#fff';
    this.floatLayer.appendChild(el);
    this.floats.push({ el, p: new THREE.Vector3(x, y, z), t: 1.1 });
  }

  damageFlash() {
    const el = this.$('#overlay-damage');
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  fade(on) { this.$('#overlay-fade').classList.toggle('on', !!on); }

  setBoss(a) { this.boss = a && !a.dead ? a : null; }

  updateBuildHint() {
    const el = this.$('#build-hint');
    const B = this.game.building;
    if (!B || !B.active) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    this.renderBuildHint();
  }

  renderBuildHint() {
    const B = this.game.building, bp = B.current();
    const el = this.$('#build-hint');
    if (!bp) { el.innerHTML = '<b>No blueprints available.</b>'; return; }
    const inv = this.game.inventory;
    const cost = bp.cost.map(([id, n]) => `<span class="${inv.count(id) >= n ? 'ok' : 'bad'}">${itemIcon(id)} ${inv.count(id)}/${n}</span>`).join(' ');
    const key = bp.id + B.valid + B.reason + inv.version + B.variant;
    if (this._bhKey === key) return;
    this._bhKey = key;
    el.innerHTML = `
      <div class="bh-title">${bp.icon} ${U.escape(bp.name)} <span class="muted">(${B.available().indexOf(bp.id) + 1}/${B.available().length})</span></div>
      <div class="bh-cost">${cost}</div>
      <div class="bh-status ${B.valid ? 'ok' : 'bad'}">${B.valid ? 'Ready to place' : U.escape(B.reason || '')}</div>
      <div class="bh-keys"><kbd>Q</kbd>/<kbd>LMB</kbd> place · <kbd>R</kbd> rotate (<kbd>⇧R</kbd> fine) · <kbd>T</kbd> colour · <kbd>Z</kbd>/<kbd>V</kbd>/wheel switch · <kbd>X</kbd> deconstruct · <kbd>G</kbd> grid · <kbd>RMB</kbd>/<kbd>Esc</kbd> exit</div>`;
  }

  /* ================================================================ per-frame HUD */
  update(dt) {
    const g = this.game;
    this.fps.frames++; this.fps.t += dt;
    if (this.fps.t >= 0.5) { this.fps.v = Math.round(this.fps.frames / this.fps.t); this.fps.frames = 0; this.fps.t = 0; }
    // Toasts.
    for (const t of this.toasts) {
      t.t -= dt;
      if (t.t < 0.4) t.el.style.opacity = Math.max(0, t.t / 0.4);
      if (t.t <= 0) t.el.remove();
    }
    this.toasts = this.toasts.filter((t) => t.t > 0);
    // Banners.
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.$('#banner').classList.add('hidden');
    } else if (this.banners.length) {
      const b = this.banners.shift();
      const el = this.$('#banner');
      el.querySelector('.b-icon').textContent = b.icon;
      el.querySelector('.b-title').textContent = b.title;
      el.querySelector('.b-sub').textContent = b.sub;
      el.querySelector('.b-extra').textContent = b.extra;
      el.classList.remove('hidden');
      el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      this.bannerT = 3.6;
    }
    // Floating texts.
    const cam = g.camera;
    const W = window.innerWidth, H = window.innerHeight;
    for (const f of this.floats) {
      f.t -= dt;
      f.p.y += dt * 1.2;
      const v = this.tmpV || (this.tmpV = new THREE.Vector3());
      v.copy(f.p).project(cam);
      if (v.z > 1 || f.t <= 0) { f.el.style.display = 'none'; }
      else {
        f.el.style.display = '';
        f.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%,-50%)`;
        f.el.style.opacity = Math.min(1, f.t * 2);
      }
      if (f.t <= 0) f.el.remove();
    }
    this.floats = this.floats.filter((f) => f.t > 0);

    if (g.state !== 'playing' && g.state !== 'paused') return;
    const pl = g.player;
    // Vitals.
    this.setBar('#v-health', pl.health / pl.maxHealth, `${Math.ceil(pl.health)} / ${pl.maxHealth}`);
    this.setBar('#v-stamina', pl.stamina / pl.maxStamina);
    this.$('#v-stamina').classList.toggle('exhausted', pl.exhausted);
    this.$('#v-health').classList.toggle('low', pl.health / pl.maxHealth < 0.25);
    const ox = this.$('#v-oxygen');
    const showOx = pl.underwater || pl.oxygen < pl.maxOxygen - 0.1;
    ox.classList.toggle('hidden', !showOx);
    if (showOx) this.setBar('#v-oxygen', pl.oxygen / pl.maxOxygen);
    this.$('#kp-pill span').textContent = g.progression.kp;
    this.$('#kp-pill').classList.toggle('glow', g.crafting.availableTechCount() > 0);
    // Prompt.
    const pe = this.$('#prompt');
    const pr = pl.prompt;
    if (pr && !this.modal && !pl.dead) {
      const html = `${pr.key ? `<kbd>${pr.key}</kbd>` : ''}<span class="pi">${pr.icon || ''}</span>${U.escape(pr.text)}`;
      if (pe._html !== html) { pe.innerHTML = html; pe._html = html; }
      pe.classList.remove('hidden');
      pe.classList.toggle('warn', !!pr.warn);
      pe.classList.toggle('urgent', !!pr.urgent);
    } else pe.classList.add('hidden');
    // Gather bar.
    const gb = this.$('#gather-bar');
    const gt = pl.gatherTarget;
    if (gt && gt.hp < gt.maxHp && !this.modal) {
      gb.classList.remove('hidden');
      gb.querySelector('.fill').style.width = `${U.clamp(gt.hp / gt.maxHp, 0, 1) * 100}%`;
    } else gb.classList.add('hidden');
    // Boss.
    const bb = this.$('#boss-bar');
    const boss = this.boss;
    if (boss && !boss.dead && !boss._removed && boss.dist !== undefined && boss.dist < 110) {
      bb.classList.remove('hidden');
      bb.querySelector('.boss-name').textContent = `${boss.sp.icon} ${boss.sp.name}`;
      bb.querySelector('.fill').style.width = `${U.clamp(boss.hp / boss.maxHp, 0, 1) * 100}%`;
    } else bb.classList.add('hidden');
    // Hotbar.
    if (this.inventoryDirty) {
      this.inventoryDirty = false;
      this.renderHotbar();
      if (this.modal === 'inventory') this.renderPanel();
    }
    // Overlays.
    const camUnder = !g.interior && g.camera.position.y < g.water.waveHeight(g.camera.position.x, g.camera.position.z) - 0.1;
    this.$('#overlay-water').classList.toggle('hidden', !camUnder);
    this.$('#click-hint').classList.toggle('hidden', g.input.locked || !!this.modal || g.state !== 'playing' || pl.dead);
    const fpsEl = this.$('#fps');
    fpsEl.classList.toggle('hidden', !SETTINGS.showFPS);
    if (SETTINGS.showFPS) fpsEl.textContent = `${this.fps.v} FPS · ${g.world.chunks.size} chunks`;
    if (g.building.active) this.renderBuildHint();
    this.updateCompass();
    this.infoTimer -= dt;
    if (this.infoTimer <= 0) {
      this.infoTimer = 0.25;
      this.updateInfo();
      this.drawMinimap();
      this.renderTracker();
    }
    if (this.modal === 'map') {
      this.mapTimer -= dt;
      if (this.mapTimer <= 0) { this.mapTimer = 0.5; this.drawWorldMap(); }
    }
  }

  setBar(sel, k, label) {
    const el = this.$(sel);
    el.querySelector('.fill').style.width = `${U.clamp(k, 0, 1) * 100}%`;
    if (label !== undefined) { const l = el.querySelector('.lbl'); if (l) l.textContent = label; }
  }

  renderHotbar() {
    const inv = this.game.inventory;
    let html = '';
    for (let i = 0; i < 9; i++) {
      const s = inv.slots[i];
      html += `<div class="hb-slot${i === inv.selected ? ' sel' : ''}" data-hb="${i}"><span class="hb-key">${i + 1}</span>${s ? itemIcon(s.id) + (s.n > 1 ? `<span class="cnt">${s.n}</span>` : '') : ''}</div>`;
    }
    this.$('#hotbar').innerHTML = html;
    const h = inv.held();
    const hn = this.$('#held-name');
    hn.textContent = h ? h.name : '';
    hn.classList.remove('show'); void hn.offsetWidth; if (h) hn.classList.add('show');
  }

  updateInfo() {
    const g = this.game, pl = g.player;
    const phase = Sky.phaseName(g.hours);
    const pIcon = { Night: '🌙', Sunrise: '🌅', Morning: '🌤️', Midday: '☀️', Afternoon: '🌞', Sunset: '🌇', Dusk: '🌆' }[phase];
    this.$('#info-time').textContent = `${pIcon} ${U.formatClock(g.hours)} · ${phase}`;
    this.$('#info-day').textContent = `Day ${g.day}`;
    this.$('#info-weather').textContent = g.interior ? '🕯️ Underground' : `${g.weather.displayIcon()} ${g.weather.displayName()}`;
    const b = g.interior ? null : g.currentBiome;
    this.$('#info-biome').textContent = g.interior ? `⛏️ ${g.interior.style.name}` : b ? `${b.icon} ${b.name}` : '';
    const y = g.interior ? (g.interior.displayY ? g.interior.displayY(pl.pos.y) : Math.round(pl.pos.y - g.interior.floorY) - 40) : Math.round(pl.pos.y);
    this.$('#info-coords').textContent = `X ${Math.round(pl.pos.x)}  Y ${y}  Z ${Math.round(pl.pos.z)}`;
  }

  /* ---------------------------------------------------------------- compass */
  markers() {
    const g = this.game, P2 = g.progression, pl = g.player;
    const out = [];
    for (const l of P2.landmarks.values()) {
      const d2 = U.dist2(pl.pos.x, pl.pos.z, l.x, l.z);
      if (d2 < 900 * 900) out.push({ x: l.x, z: l.z, icon: LANDMARK_TYPES[l.type].icon, name: LANDMARK_TYPES[l.type].name, kind: 'lm' });
    }
    const sense = g.crafting.hasAbility('Treasure Sense') || g.inventory.stat('sense') > 0 || g.admin.revealMap;
    if (sense && !g.interior) {
      for (const d of g.landmarks.nearby(pl.pos.x, pl.pos.z, 700)) {
        if (!P2.landmarks.has(d.id)) out.push({ x: d.x, z: d.z, icon: '❔', name: 'Undiscovered', kind: 'unk' });
      }
    }
    for (const s of g.building.beacons()) out.push({ x: s.x, z: s.z, icon: '🔦', name: 'Beacon', kind: 'beacon' });
    for (const s of g.building.portals()) out.push({ x: s.x, z: s.z, icon: '🌀', name: 'Portal Stone', kind: 'portal' });
    if (g.spawnPoint && g.spawnPoint.kind) out.push({ x: g.spawnPoint.x, z: g.spawnPoint.z, icon: g.spawnPoint.kind === 'bed' ? '🛏️' : '🔥', name: 'Respawn point', kind: 'home' });
    if (this.waypoint) out.push({ x: this.waypoint.x, z: this.waypoint.z, icon: '📍', name: 'Waypoint', kind: 'wp' });
    const boss = g.wildlife.activeBoss();
    if (boss) out.push({ x: boss.pos.x, z: boss.pos.z, icon: '💀', name: boss.sp.name, kind: 'boss' });
    return out;
  }

  updateCompass() {
    const g = this.game, pl = g.player;
    const camH = headingOf(Math.sin(pl.camYaw), Math.cos(pl.camYaw));
    const W = 480, half = W / 2, pxPerRad = W / Math.PI;
    for (const el of this.compassTicks) {
      const deg = +el.dataset.deg;
      const rel = U.angleDelta(camH, deg * Math.PI / 180);
      if (Math.abs(rel) > Math.PI / 2) { el.style.display = 'none'; continue; }
      el.style.display = '';
      el.style.transform = `translateX(${half + rel * pxPerRad}px)`;
    }
    const deg = Math.round((((camH * 180 / Math.PI) % 360) + 360) % 360);
    this.$('#compass-heading').textContent = `${deg}°`;
    if (!this._mk || this._mkT-- <= 0) { this._mk = this.markers(); this._mkT = 10; }
    let html = '';
    for (const m of this._mk) {
      const dx = m.x - pl.pos.x, dz = m.z - pl.pos.z;
      const rel = U.angleDelta(camH, headingOf(dx, dz));
      if (Math.abs(rel) > Math.PI / 2) continue;
      const d = Math.hypot(dx, dz);
      html += `<div class="cmark ${m.kind}" style="transform:translateX(${(half + rel * pxPerRad).toFixed(1)}px)"><span>${m.icon}</span><em>${d < 1000 ? Math.round(d) + 'm' : (d / 1000).toFixed(1) + 'km'}</em></div>`;
    }
    if (this.compassMarkers._html !== html) { this.compassMarkers.innerHTML = html; this.compassMarkers._html = html; }
  }

  /* ---------------------------------------------------------------- maps */
  chunkImage(key) {
    let c = this.chunkCanvas.get(key);
    if (c) return c;
    const data = this.game.world.getMapThumb(key);
    c = document.createElement('canvas');
    c.width = c.height = 8;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(8, 8);
    img.data.set(data);
    ctx.putImageData(img, 0, 0);
    this.chunkCanvas.set(key, c);
    return c;
  }

  drawMinimap() {
    const g = this.game, ctx = this.mctx, pl = g.player;
    const W = this.minimap.width, H = this.minimap.height;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); ctx.clip();
    if (g.interior) {
      if (g.interior.drawMap) g.interior.drawMap(ctx, W, H);
      else this.drawInteriorMap(ctx, W, H);
    } else {
      ctx.fillStyle = '#1f5a8a'; ctx.fillRect(0, 0, W, H);
      const scale = W / 300; // 300 m across
      const S = CONFIG.CHUNK_SIZE;
      const pcx = Math.floor(pl.pos.x / S), pcz = Math.floor(pl.pos.z / S);
      ctx.imageSmoothingEnabled = true;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const cx = pcx + dx, cz = pcz + dz;
        const key = U.key(cx, cz);
        const sx = W / 2 + (cx * S - pl.pos.x) * scale, sy = H / 2 + (cz * S - pl.pos.z) * scale;
        ctx.drawImage(this.chunkImage(key), sx, sy, S * scale + 0.6, S * scale + 0.6);
      }
      // Structures.
      ctx.fillStyle = '#ffe7a8';
      for (const s of g.building.structures) {
        if (s.y < -1000) continue; // built in the Deep
        const sx = W / 2 + (s.x - pl.pos.x) * scale, sy = H / 2 + (s.z - pl.pos.z) * scale;
        if (sx < -4 || sy < -4 || sx > W + 4 || sy > H + 4) continue;
        ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      }
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const m of this._mk || []) {
        let sx = W / 2 + (m.x - pl.pos.x) * scale, sy = H / 2 + (m.z - pl.pos.z) * scale;
        const dx = sx - W / 2, dy = sy - H / 2, d = Math.hypot(dx, dy), R = W / 2 - 12;
        if (d > R) { if (m.kind === 'unk') continue; sx = W / 2 + dx / d * R; sy = H / 2 + dy / d * R; ctx.globalAlpha = 0.7; }
        ctx.fillText(m.icon, sx, sy);
        ctx.globalAlpha = 1;
      }
      // Animals nearby (hostiles in red).
      for (const a of g.wildlife.animals) {
        if (a.dead || a.interior || a.npc) continue;
        const sx = W / 2 + (a.pos.x - pl.pos.x) * scale, sy = H / 2 + (a.pos.z - pl.pos.z) * scale;
        if (Math.hypot(sx - W / 2, sy - H / 2) > W / 2 - 6) continue;
        ctx.fillStyle = a.sp.type === 'hostile' || a.isBoss ? '#ff5a4a' : a.sp.type === 'neutral' ? '#ffb24a' : '#f4f4f4';
        ctx.beginPath(); ctx.arc(sx, sy, a.isBoss ? 4 : 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Player arrow.
    const h = headingOf(Math.sin(pl.yaw), Math.cos(pl.yaw));
    ctx.translate(W / 2, H / 2); ctx.rotate(h);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1a2a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
    // Camera view cone + north label.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('N', W / 2, 14);
    ctx.restore();
  }

  drawInteriorMap(ctx, W, H) {
    const it = this.game.interior, pl = this.game.player;
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, W, H);
    const scale = W / 90;
    ctx.fillStyle = '#8a8070';
    const C = it.CELL;
    for (let j = 0; j < it.W; j++) for (let i = 0; i < it.W; i++) {
      if (!it.grid[j * it.W + i]) continue;
      const [x, z] = it.cellCenter(i, j);
      const sx = W / 2 + (x - C / 2 - pl.pos.x) * scale, sy = H / 2 + (z - C / 2 - pl.pos.z) * scale;
      ctx.fillRect(sx, sy, C * scale + 0.5, C * scale + 0.5);
    }
    const [ex, ez] = [it.entry.x, it.entry.z - 3.5];
    ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⬆️', W / 2 + (ex - pl.pos.x) * scale, H / 2 + (ez - pl.pos.z) * scale);
    for (const a of this.game.wildlife.animals) {
      if (!a.interior || a.dead) continue;
      ctx.fillStyle = a.isBoss ? '#ff3a3a' : '#ff8a6a';
      ctx.beginPath(); ctx.arc(W / 2 + (a.pos.x - pl.pos.x) * scale, H / 2 + (a.pos.z - pl.pos.z) * scale, a.isBoss ? 4 : 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawWorldMap() {
    const cv = this.panel.querySelector('#worldmap');
    if (!cv) return;
    const g = this.game, pl = g.player;
    const rect = cv.getBoundingClientRect();
    if (cv.width !== Math.floor(rect.width) || cv.height !== Math.floor(rect.height)) { cv.width = Math.floor(rect.width); cv.height = Math.floor(rect.height); }
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height, v = this.mapView, sc = v.scale;
    ctx.fillStyle = '#0f1a24'; ctx.fillRect(0, 0, W, H);
    const S = CONFIG.CHUNK_SIZE;
    const x0 = v.x - W / 2 / sc, z0 = v.z - H / 2 / sc, x1 = v.x + W / 2 / sc, z1 = v.z + H / 2 / sc;
    ctx.imageSmoothingEnabled = sc > 0.3;
    const cs = S * sc + 0.6;
    for (const key of g.world.explored) {
      const i = key.indexOf(',');
      const cx = +key.slice(0, i), cz = +key.slice(i + 1);
      if ((cx + 1) * S < x0 || cx * S > x1 || (cz + 1) * S < z0 || cz * S > z1) continue;
      ctx.drawImage(this.chunkImage(key), (cx * S - x0) * sc, (cz * S - z0) * sc, cs, cs);
    }
    // Grid.
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
    const gstep = sc > 0.6 ? 256 : sc > 0.15 ? 512 : 2048;
    for (let gx = Math.ceil(x0 / gstep) * gstep; gx < x1; gx += gstep) { ctx.beginPath(); ctx.moveTo((gx - x0) * sc, 0); ctx.lineTo((gx - x0) * sc, H); ctx.stroke(); }
    for (let gz = Math.ceil(z0 / gstep) * gstep; gz < z1; gz += gstep) { ctx.beginPath(); ctx.moveTo(0, (gz - z0) * sc); ctx.lineTo(W, (gz - z0) * sc); ctx.stroke(); }
    // Realm boundary.
    ctx.strokeStyle = 'rgba(255,230,160,0.25)'; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.arc((0 - x0) * sc, (0 - z0) * sc, CONFIG.REALM_RADIUS * S * sc, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Markers.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const fs = U.clamp(12 + sc * 10, 12, 22);
    ctx.font = `${fs}px sans-serif`;
    const all = this.markers();
    for (const l of g.progression.landmarks.values()) if (U.dist2(pl.pos.x, pl.pos.z, l.x, l.z) >= 900 * 900) all.push({ x: l.x, z: l.z, icon: LANDMARK_TYPES[l.type].icon, name: LANDMARK_TYPES[l.type].name, kind: 'lm' });
    this.mapHover = null;
    for (const m of all) {
      if (m.kind === 'boss') continue;
      const sx = (m.x - x0) * sc, sy = (m.z - z0) * sc;
      if (sx < -20 || sy < -20 || sx > W + 20 || sy > H + 20) continue;
      ctx.fillText(m.icon, sx, sy);
      if (this.mouseMap && Math.hypot(this.mouseMap.x - sx, this.mouseMap.y - sy) < fs * 0.7) this.mapHover = m;
    }
    ctx.fillStyle = '#ffe7a8';
    for (const s of g.building.structures) if (s.y > -1000) ctx.fillRect((s.x - x0) * sc - 1.5, (s.z - z0) * sc - 1.5, 3, 3);
    // Player.
    const px = (pl.pos.x - x0) * sc, pz = (pl.pos.z - z0) * sc;
    ctx.save(); ctx.translate(px, pz); ctx.rotate(headingOf(Math.sin(pl.yaw), Math.cos(pl.yaw)));
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#d0543a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
    if (this.mapHover) {
      const m = this.mapHover;
      const d = Math.hypot(m.x - pl.pos.x, m.z - pl.pos.z);
      ctx.font = 'bold 13px Nunito, sans-serif';
      const txt = `${m.name} · ${U.formatDistance(d)}`;
      const tw = ctx.measureText(txt).width + 16;
      ctx.fillStyle = 'rgba(10,16,24,0.85)';
      ctx.fillRect(this.mouseMap.x + 12, this.mouseMap.y - 12, tw, 24);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
      ctx.fillText(txt, this.mouseMap.x + 20, this.mouseMap.y);
    }
    const info = this.panel.querySelector('#map-info');
    if (info) info.textContent = `${g.world.explored.size} chunks explored · Realm explored ${g.progression.explorationPct().toFixed(1)}% · Scale ${Math.round(100 / sc)} m per 100 px`;
  }

  bindWorldMap() {
    const cv = this.panel.querySelector('#worldmap');
    if (!cv) return;
    const v = this.mapView;
    cv.addEventListener('mousedown', (e) => { this.mapDrag = { x: e.clientX, y: e.clientY, vx: v.x, vz: v.z, moved: false }; });
    window.addEventListener('mouseup', this._mapUp || (this._mapUp = (e) => {
      if (this.mapDrag && !this.mapDrag.moved && this.modal === 'map' && e.target.id === 'worldmap') {
        const r = e.target.getBoundingClientRect();
        const wx = v.x + (e.clientX - r.left - r.width / 2) / v.scale, wz = v.z + (e.clientY - r.top - r.height / 2) / v.scale;
        if (e.button === 0) {
          this.waypoint = this.waypoint && Math.hypot(this.waypoint.x - wx, this.waypoint.z - wz) < 12 / v.scale ? null : { x: wx, z: wz };
          this._mk = null;
          this.drawWorldMap();
        }
      }
      this.mapDrag = null;
    }));
    cv.addEventListener('mousemove', (e) => {
      const r = cv.getBoundingClientRect();
      this.mouseMap = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (this.mapDrag) {
        const dx = e.clientX - this.mapDrag.x, dy = e.clientY - this.mapDrag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) this.mapDrag.moved = true;
        v.x = this.mapDrag.vx - dx / v.scale; v.z = this.mapDrag.vz - dy / v.scale;
      }
      this.drawWorldMap();
    });
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      const k = e.deltaY > 0 ? 0.8 : 1.25;
      v.scale = U.clamp(v.scale * k, 0.04, 3);
      this.drawWorldMap();
    }, { passive: false });
  }

  /* ---------------------------------------------------------------- tracker */
  renderTracker() {
    const g = this.game;
    const objs = g.progression.objectives();
    let html = '<div class="tr-title">Objectives <kbd>Tab</kbd></div>';
    for (const o of objs) {
      if (o.hint) { html += `<div class="tr-item hint">💡 ${U.escape(o.text)}</div>`; continue; }
      const prog = o.need ? (o.pct ? ` <b>${o.cur}%</b>` : ` <b>${o.cur}/${o.need}</b>`) : '';
      html += `<div class="tr-item${o.main ? ' main' : ''}${o.done ? ' done' : ''}">${o.done ? '✔' : o.main ? '➤' : '•'} ${U.escape(o.text)}${prog}</div>`;
    }
    const el = this.$('#tracker');
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
  }

  /* ================================================================ panels */
  get isOpen() { return !!this.modal || !this.dialog.classList.contains('hidden'); }

  togglePanel(name, tab) {
    if (this.modal === name && (!tab || this.tab[name] === tab)) this.closeAll();
    else this.openPanel(name, tab);
  }

  openPanel(name, tab) {
    const g = this.game;
    this.closeDialog(true);
    this.modal = name;
    if (tab) this.tab[name] = tab;
    this.panel.classList.remove('hidden');
    this.panel.dataset.panel = name;
    this.selectedSlot = null;
    if (g.state === 'playing') g.releasePointer();
    if (name === 'map') {
      const pl = g.player;
      this.mapView.x = pl.pos.x; this.mapView.z = pl.pos.z;
    }
    this.renderPanel();
    g.audio.play('ui');
  }

  closeAll(keepPointer) {
    const wasOpen = this.isOpen;
    this.modal = null;
    this.panel.classList.add('hidden');
    this.tooltip.classList.add('hidden');
    this.closeDialog(true);
    if (wasOpen && !keepPointer && this.game.state === 'playing') this.game.capturePointer();
  }

  closeAllPanels() { this.closeAll(true); }

  closeDialog(silent) {
    const was = !this.dialog.classList.contains('hidden');
    this.dialog.classList.add('hidden');
    this.dialogData = null;
    if (was && !silent && !this.modal && this.game.state === 'playing') this.game.capturePointer();
  }

  tabs(name, list) {
    const cur = this.tab[name] || list[0][0];
    this.tab[name] = cur;
    return `<div class="tabs">${list.map(([id, label]) => `<button class="tab${id === cur ? ' active' : ''}" data-act="tab" data-panel="${name}" data-tab="${id}">${label}</button>`).join('')}<button class="close" data-act="close" title="Close (Esc)">✕</button></div>`;
  }

  renderPanel() {
    const n = this.modal;
    if (!n) return;
    let html = '';
    if (n === 'inventory') html = this.renderInventoryPanel();
    else if (n === 'map') html = this.renderMapPanel();
    else if (n === 'journal') html = this.renderJournalPanel();
    else if (n === 'pause') html = this.renderPausePanel();
    else if (n === 'settings') html = this.renderSettingsPanel();
    else if (n === 'controls') html = this.renderControlsPanel();
    else if (n === 'death') html = this.renderDeathPanel();
    else if (n === 'completion') html = this.renderCompletionPanel();
    const scroll = this.panelInner.querySelector('.scroll');
    const st = scroll ? scroll.scrollTop : 0;
    this.panelInner.innerHTML = html;
    const ns = this.panelInner.querySelector('.scroll');
    if (ns) ns.scrollTop = st;
    if (n === 'map') { this.bindWorldMap(); requestAnimationFrame(() => this.drawWorldMap()); }
  }

  /* ---------------------------------------------------------------- inventory */
  renderInventoryPanel() {
    const tab = this.tab.inventory || 'items';
    let body = '';
    if (tab === 'items') body = this.renderItems();
    else if (tab === 'crafting') body = this.renderCrafting();
    else if (tab === 'tech') body = this.renderTech();
    else if (tab === 'build') body = this.renderBuild();
    const avail = this.game.crafting.availableTechCount();
    return this.tabs('inventory', [['items', '🎒 Inventory <kbd>I</kbd>'], ['crafting', '🛠️ Crafting <kbd>C</kbd>'], ['tech', `💡 Technology <kbd>K</kbd>${avail ? ` <span class="badge">${avail}</span>` : ''}`], ['build', '🏗️ Build <kbd>B</kbd>']]) + body;
  }

  slotHTML(s, i) {
    const sel = this.selectedSlot === i ? ' sel' : '';
    const hb = i < 9 ? ' hotbar' : '';
    const held = i === this.game.inventory.selected ? ' held' : '';
    if (!s) return `<div class="slot empty${sel}${hb}${held}" data-slot="${i}" data-act="slot">${i < 9 ? `<span class="hb-key">${i + 1}</span>` : ''}</div>`;
    const d = ITEMS[s.id];
    return `<div class="slot${sel}${hb}${held} cat-${d.cat}" data-slot="${i}" data-act="slot" draggable="true" data-tip="item:${s.id}">${i < 9 ? `<span class="hb-key">${i + 1}</span>` : ''}${itemIcon(s.id)}${s.n > 1 ? `<span class="cnt">${s.n}</span>` : ''}</div>`;
  }

  renderItems() {
    const g = this.game, inv = g.inventory, pl = g.player;
    let grid = '';
    for (let i = 0; i < inv.size; i++) grid += this.slotHTML(inv.slots[i], i);
    let eq = '';
    for (const [slot, label, icon] of EQUIP_SLOTS) {
      const id = inv.equipment[slot];
      eq += `<div class="eq-slot${id ? '' : ' empty'}" data-eq="${slot}" data-act="unequip" ${id ? `data-tip="item:${id}"` : ''}><span class="eq-label">${label}</span>${id ? itemIcon(id) : `<span class="ico ghost">${icon}</span>`}</div>`;
    }
    const sel = this.selectedSlot !== null ? inv.slots[this.selectedSlot] : null;
    let detail = '<div class="muted center pad">Select an item to see details.<br><br>Drag items to rearrange them. Slots 1–9 form your hotbar.</div>';
    if (sel) {
      const d = ITEMS[sel.id];
      const acts = [];
      if (d.equip) acts.push(['equip', 'Equip']);
      else if (d.vehicle) acts.push(['use', 'Deploy']);
      else if (d.food || d.stamina) acts.push(['use', d.cat === 'consumable' ? 'Use' : 'Eat']);
      if (this.selectedSlot >= 9) acts.push(['tohotbar', 'Move to hotbar']);
      if (d.cat !== 'artifact') acts.push(['drop', sel.n > 1 ? 'Discard stack' : 'Discard']);
      detail = `<div class="detail-icon">${itemIcon(sel.id, 'big')}</div>
        <div class="detail-name">${U.escape(d.name)}${sel.n > 1 ? ` ×${sel.n}` : ''}</div>
        <div class="detail-cat cat-${d.cat}">${ITEM_CATEGORIES[d.cat]}</div>
        <div class="detail-desc">${U.escape(d.desc)}</div>
        ${this.itemStats(d)}
        <div class="detail-acts">${acts.map(([a, l]) => `<button class="btn${a === 'drop' ? ' danger' : ''}" data-act="${a}">${l}</button>`).join('')}</div>`;
    }
    const armor = Math.round(inv.armor() * 100);
    return `<div class="inv-layout">
      <div class="inv-left">
        <div class="section-title">Equipment</div>
        <div class="eq-grid">${eq}</div>
        <div class="char-stats">
          <div>❤️ Health <b>${Math.ceil(pl.health)}/${pl.maxHealth}</b></div>
          <div>⚡ Stamina <b>${Math.ceil(pl.stamina)}/${pl.maxStamina}</b></div>
          <div>🛡️ Armour <b>${armor}%</b></div>
          <div>🏃 Speed <b>+${Math.round((inv.stat('speed') + pl.abilities.speed - 1) * 100)}%</b></div>
          <div>🫧 Breath <b>${Math.round(pl.maxOxygen)}s</b></div>
          <div>🪙 Gold <b>${inv.count('gold_coin')}</b></div>
        </div>
      </div>
      <div class="inv-center"><div class="section-title">Backpack</div><div class="inv-grid">${grid}</div></div>
      <div class="inv-right">${detail}</div>
    </div>`;
  }

  itemStats(d) {
    const rows = [];
    if (d.tool) {
      const t = d.tool;
      if (t.type === 'axe' || t.type === 'pickaxe') rows.push(`Tool tier <b>${t.tier}</b>`);
      rows.push(`Damage <b>${t.dmg}</b>`);
    }
    if (d.equip) {
      const e = d.equip;
      if (e.armor) rows.push(`Armour <b>${Math.round(e.armor * 100)}%</b>`);
      if (e.speed) rows.push(`Speed <b>+${Math.round(e.speed * 100)}%</b>`);
      if (e.climb) rows.push(`Climb cost <b>-${Math.round(e.climb * 100)}%</b>`);
      if (e.oxygen) rows.push(`Breath <b>+${e.oxygen}s</b>`);
      if (e.light) rows.push('Emits <b>light</b>');
      if (e.glide) rows.push('Enables <b>gliding</b>');
      if (e.sense) rows.push('Reveals <b>landmarks</b>');
      rows.push(`Slot: <b>${e.slot}</b>`);
    }
    if (d.block) rows.push('Right-click in the Deep to <b>place as a block</b>');
    if (d.food) rows.push(`Restores <b>${d.food}</b> health`);
    if (d.stamina) rows.push(`Restores <b>${d.stamina}</b> stamina`);
    if (MERCHANT_BUYS[d.id]) rows.push(`Merchants pay <b>${MERCHANT_BUYS[d.id]}</b> 🪙`);
    return rows.length ? `<div class="detail-stats">${rows.map((r) => `<div>${r}</div>`).join('')}</div>` : '';
  }

  renderCrafting() {
    const g = this.game, C = g.crafting, inv = g.inventory;
    const cats = ['All', ...Array.from(new Set(RECIPES.map((r) => r.cat)))];
    const near = Object.keys(STATION_NAMES).filter((s) => g.building.nearStation(s));
    let list = '';
    const recipes = RECIPES.filter((r) => this.craftCat === 'All' || r.cat === this.craftCat);
    recipes.sort((a, b) => (C.isUnlocked(b.tech) - C.isUnlocked(a.tech)) || (C.canCraft(b) - C.canCraft(a)));
    for (const r of recipes) {
      const d = ITEMS[r.out];
      const unlocked = C.isUnlocked(r.tech);
      if (!unlocked) {
        list += `<div class="recipe locked" data-tip="item:${r.out}"><div class="r-icon">${itemIcon(r.out)}</div><div class="r-main"><div class="r-name">${U.escape(d.name)}</div><div class="r-req">🔒 Requires ${TECH[r.tech].icon} ${TECH[r.tech].name}</div></div></div>`;
        continue;
      }
      const st = C.stationOk(r);
      const can = C.canCraft(r);
      const cost = r.cost.map(([id, n]) => `<span class="${inv.count(id) >= n ? 'ok' : 'bad'}" data-tip="item:${id}">${itemIcon(id)} ${inv.count(id)}/${n}</span>`).join('');
      list += `<div class="recipe${can ? ' can' : ''}" data-tip="item:${r.out}">
        <div class="r-icon">${itemIcon(r.out)}${r.n > 1 ? `<span class="cnt">${r.n}</span>` : ''}</div>
        <div class="r-main"><div class="r-name">${U.escape(d.name)}</div><div class="r-cost">${cost}</div>
        ${r.station ? `<div class="r-station ${st ? 'ok' : 'bad'}">${st ? '✔' : '✖'} Near a ${STATION_NAMES[r.station]}</div>` : ''}</div>
        <div class="r-acts"><button class="btn" data-act="craft" data-r="${r.id}" ${can ? '' : 'disabled'}>Craft</button><button class="btn small" data-act="craft5" data-r="${r.id}" ${can ? '' : 'disabled'}>×5</button></div>
      </div>`;
    }
    return `<div class="craft-head">
        <div class="chips">${cats.map((c) => `<button class="chip${c === this.craftCat ? ' active' : ''}" data-act="craftcat" data-cat="${c}">${c}</button>`).join('')}</div>
        <div class="muted">Nearby stations: ${near.length ? near.map((s) => STATION_NAMES[s]).join(', ') : 'none — build a Workbench, Campfire, Forge or Altar'}</div>
      </div><div class="scroll recipe-list">${list}</div>`;
  }

  renderTech() {
    const g = this.game, C = g.crafting, P2 = g.progression;
    let cards = '';
    for (const id of TECH_IDS) {
      const t = TECH[id];
      const st = C.techStatus(id);
      const rp = C.reqProgress(t);
      const pre = t.prereq ? t.prereq.map((p) => `<span class="${C.isUnlocked(p) ? 'ok' : 'bad'}">${TECH[p].icon} ${TECH[p].name}</span>`).join(' ') : '';
      const unlocks = [
        ...RECIPES.filter((r) => r.tech === id).map((r) => itemIcon(r.out)),
        ...BLUEPRINT_IDS.filter((b) => BLUEPRINTS[b].tech === id).map((b) => `<span class="ico">${BLUEPRINTS[b].icon}</span>`),
      ].join('');
      cards += `<div class="tech ${st}">
        <div class="t-head"><span class="t-icon">${t.icon}</span><div><div class="t-name">${t.name}</div><div class="t-cost">${t.cost ? `💡 ${t.cost} KP` : 'Known'}</div></div></div>
        <div class="t-desc">${U.escape(t.desc)}</div>
        ${t.req ? `<div class="t-req ${rp.met ? 'ok' : ''}">${rp.met ? '✔' : '◌'} ${U.escape(rp.text)}${rp.need > 1 ? ` (${rp.cur}/${rp.need})` : ''}<div class="mini-bar"><div style="width:${rp.pct * 100}%"></div></div></div>` : ''}
        ${pre ? `<div class="t-pre">Requires: ${pre}</div>` : ''}
        <div class="t-unlocks">${unlocks}</div>
        ${st === 'unlocked' ? '<div class="t-state ok">✔ Unlocked</div>' : st === 'available' ? `<button class="btn primary" data-act="unlock" data-t="${id}">Unlock</button>` : st === 'expensive' ? '<div class="t-state">Not enough Knowledge</div>' : '<div class="t-state muted">Locked</div>'}
      </div>`;
    }
    return `<div class="tech-head">💡 Knowledge Points: <b>${P2.kp}</b> <span class="muted">— earned by discovering landmarks, biomes, creatures, lore, guardians, artifacts and achievements.</span></div><div class="scroll tech-grid">${cards}</div>`;
  }

  renderBuild() {
    const g = this.game, inv = g.inventory, C = g.crafting;
    let list = '';
    for (const id of BLUEPRINT_IDS) {
      const bp = BLUEPRINTS[id];
      const un = C.isUnlocked(bp.tech);
      const can = un && inv.has(bp.cost);
      const cost = bp.cost.map(([iid, n]) => `<span class="${inv.count(iid) >= n ? 'ok' : 'bad'}" data-tip="item:${iid}">${itemIcon(iid)} ${inv.count(iid)}/${n}</span>`).join('');
      list += `<div class="recipe${can ? ' can' : ''}${un ? '' : ' locked'}">
        <div class="r-icon"><span class="ico">${bp.icon}</span></div>
        <div class="r-main"><div class="r-name">${bp.name} <span class="muted small">${bp.cat}</span></div><div class="r-desc">${U.escape(bp.desc)}</div>
        ${un ? `<div class="r-cost">${cost}</div>` : `<div class="r-req">🔒 Requires ${TECH[bp.tech].icon} ${TECH[bp.tech].name}</div>`}</div>
        <div class="r-acts">${un ? `<button class="btn" data-act="blueprint" data-b="${id}">Select</button>` : ''}</div>
      </div>`;
    }
    return `<div class="craft-head"><div class="muted">Select a blueprint, then aim and press <kbd>Q</kbd> or click to place it. Structures you build are saved with your world. You have built <b>${g.building.structures.length}</b> structures.</div></div><div class="scroll recipe-list">${list}</div>`;
  }

  /* ---------------------------------------------------------------- map */
  renderMapPanel() {
    return `${this.tabs('map', [['map', '🗺️ World Map <kbd>M</kbd>']])}
      <div class="map-wrap"><canvas id="worldmap"></canvas>
        <div class="map-legend">Drag to pan · Scroll to zoom · Click to place or clear a waypoint 📍<br>
        <button class="btn small" data-act="mapcenter">Centre on me</button></div>
      </div><div id="map-info" class="muted"></div>`;
  }

  /* ---------------------------------------------------------------- journal */
  renderJournalPanel() {
    const tab = this.tab.journal || 'objectives';
    let body = '';
    if (tab === 'objectives') body = this.renderObjectives();
    else if (tab === 'journal') body = this.renderJournal();
    else if (tab === 'achievements') body = this.renderAchievements();
    else if (tab === 'stats') body = this.renderStats();
    return this.tabs('journal', [['objectives', '🎯 Objectives'], ['journal', '📖 Journal <kbd>J</kbd>'], ['achievements', '🏆 Achievements'], ['stats', '📊 Statistics']]) + body;
  }

  renderObjectives() {
    const g = this.game, P2 = g.progression;
    const cs = P2.completionState();
    const objs = P2.objectives().filter((o) => !o.hint);
    const lmTypes = LANDMARK_TYPE_IDS.map((t) => {
      const has = P2.landmarkTypes.has(t);
      return `<div class="pill ${has ? 'ok' : ''}">${has ? LANDMARK_TYPES[t].icon + ' ' + LANDMARK_TYPES[t].name : '❔ Unknown'}</div>`;
    }).join('');
    const arts = ARTIFACT_IDS.map((a) => {
      const has = P2.artifacts.has(a);
      return `<div class="artifact ${has ? 'ok' : ''}" ${has ? `data-tip="item:${a}"` : ''}><div class="a-icon">${has ? itemIcon(a, 'big') : '<span class="ico ghost big">?</span>'}</div><div class="a-name">${has ? ITEMS[a].name : 'Undiscovered'}</div></div>`;
    }).join('');
    const hints = [
      ['sunstone_crown', 'Atop an Ancient Temple'], ['tidecaller_conch', 'Lost with a shipwreck'], ['verdant_seed', 'Guarded by a Giant Tree'],
      ['frostbound_lantern', 'At a shrine in the frozen north'], ['ember_heart', 'Within a volcanic crater'], ['starfall_compass', 'On an island in the sky'],
      ['heart_of_mountain', 'Deep inside a Crystal Cave'], ['barrow_sigil', 'In the depths of a dungeon'],
    ];
    return `<div class="scroll">
      <div class="section-title">Current Goals</div>
      ${objs.map((o) => `<div class="obj${o.done ? ' done' : ''}${o.main ? ' main' : ''}">${o.done ? '✔' : '◌'} ${U.escape(o.text)}${o.need ? `<div class="mini-bar"><div style="width:${U.clamp(o.cur / o.need, 0, 1) * 100}%"></div></div>` : ''}</div>`).join('')}
      <div class="section-title">The Path to Completion</div>
      <div class="complete-reqs">
        <div class="${cs.journal ? 'ok' : ''}">${cs.journal ? '✔' : '◌'} Complete the journal — ${P2.journalPct().toFixed(0)}%</div>
        <div class="${cs.landmarks ? 'ok' : ''}">${cs.landmarks ? '✔' : '◌'} Discover every type of landmark — ${P2.landmarkTypes.size}/${LANDMARK_TYPE_IDS.length}</div>
        <div class="${cs.artifacts ? 'ok' : ''}">${cs.artifacts ? '✔' : '◌'} Collect all legendary artifacts — ${P2.artifacts.size}/${ARTIFACT_IDS.length}</div>
      </div>
      <div class="section-title">Legendary Artifacts</div><div class="artifact-grid">${arts}</div>
      <div class="hint-list">${hints.map(([a, h]) => `<div class="${P2.artifacts.has(a) ? 'ok' : ''}">${P2.artifacts.has(a) ? '✔' : '✦'} ${h}</div>`).join('')}</div>
      <div class="section-title">Landmark Types</div><div class="pill-grid">${lmTypes}</div>
    </div>`;
  }

  renderJournal() {
    const g = this.game, P2 = g.progression;
    const sub = this.journalSub;
    const subs = [['biomes', `🌍 Biomes ${P2.biomes.size}/${BIOME_IDS.length}`], ['creatures', `🦌 Creatures ${P2.journalCreatures()}/${JOURNAL_CREATURES.length}`], ['lore', `📜 Lore ${P2.lore.size}/${LORE.length}`], ['landmarks', `🧭 Places ${P2.landmarks.size}`]];
    let body = '';
    if (sub === 'biomes') {
      body = `<div class="card-grid">${BIOME_IDS.map((id) => {
        const b = BIOMES[id], has = P2.biomes.has(id);
        return `<div class="jcard ${has ? 'ok' : ''}"><div class="j-icon">${has ? b.icon : '❔'}</div><div class="j-name">${has ? b.name : 'Undiscovered'}</div><div class="j-desc">${has ? U.escape(b.desc || '') : ''}</div></div>`;
      }).join('')}</div>`;
    } else if (sub === 'creatures') {
      body = `<div class="card-grid">${JOURNAL_CREATURES.map((id) => {
        const s = SPECIES[id], has = P2.creatures.has(id);
        const tag = s.ambient ? 'Ambient' : s.type === 'hostile' ? 'Hostile' : s.type === 'neutral' ? 'Territorial' : 'Peaceful';
        return `<div class="jcard ${has ? 'ok' : ''}"><div class="j-icon">${has ? s.icon : '❔'}</div><div class="j-name">${has ? s.name : 'Unknown creature'}</div><div class="j-desc">${has ? tag : ''}</div></div>`;
      }).join('')}</div>
      <div class="section-title">Guardians</div><div class="card-grid">${BOSS_IDS.map((id) => {
        const s = SPECIES[id], seen = P2.creatures.has(id), beat = P2.bossKinds.has(id);
        return `<div class="jcard boss ${beat ? 'ok' : ''}"><div class="j-icon">${seen || beat ? s.icon : '❔'}</div><div class="j-name">${seen || beat ? s.name : 'Unknown guardian'}</div><div class="j-desc">${beat ? 'Defeated' : seen ? 'Encountered' : ''}</div></div>`;
      }).join('')}</div>`;
    } else if (sub === 'lore') {
      body = `<div class="lore-list">${LORE.map((l, i) => P2.lore.has(i) ? `<div class="lore-item" data-act="readlore" data-i="${i}"><b>📜 ${U.escape(l.title)}</b><span>${U.escape(l.text.slice(0, 90))}…</span></div>` : '<div class="lore-item locked"><b>🔒 Unread inscription</b><span>Find lore tablets at ruins, temples, shrines, caves — or ask a village elder.</span></div>').join('')}</div>`;
    } else {
      const list = Array.from(P2.landmarks.values());
      const pl = g.player;
      list.sort((a, b) => U.dist2(pl.pos.x, pl.pos.z, a.x, a.z) - U.dist2(pl.pos.x, pl.pos.z, b.x, b.z));
      body = list.length ? `<div class="place-list">${list.map((l) => {
        const t = LANDMARK_TYPES[l.type], d = Math.hypot(l.x - pl.pos.x, l.z - pl.pos.z);
        return `<div class="place"><span>${t.icon} ${t.name}</span><span class="muted">${U.formatDistance(d)} ${dirWord(headingOf(l.x - pl.pos.x, l.z - pl.pos.z))} · (${l.x}, ${l.z})</span><button class="btn small" data-act="waypoint" data-x="${l.x}" data-z="${l.z}">📍</button></div>`;
      }).join('')}</div>` : '<div class="muted pad">No places discovered yet. Watch your compass for landmarks.</div>';
    }
    return `<div class="chips">${subs.map(([id, l]) => `<button class="chip${id === sub ? ' active' : ''}" data-act="jsub" data-sub="${id}">${l}</button>`).join('')}<span class="muted" style="margin-left:auto">Journal ${P2.journalPct().toFixed(0)}% complete</span></div><div class="scroll">${body}</div>`;
  }

  renderAchievements() {
    const P2 = this.game.progression;
    return `<div class="muted pad-s">${P2.achievements.size} / ${ACHIEVEMENTS.length} unlocked</div><div class="scroll card-grid">${ACHIEVEMENTS.map((a) => {
      const has = P2.achievements.has(a.id);
      return `<div class="jcard ach ${has ? 'ok' : ''}"><div class="j-icon">${has ? a.icon : '🔒'}</div><div class="j-name">${a.name}</div><div class="j-desc">${U.escape(a.desc)}</div></div>`;
    }).join('')}</div>`;
  }

  statRows() {
    const g = this.game, P2 = g.progression, s = P2.stats;
    return [
      ['⏱️ Playtime', U.formatDuration(s.playtime)], ['🗺️ Realm explored', `${P2.explorationPct().toFixed(1)}%`],
      ['🧭 Locations discovered', P2.landmarks.size], ['✨ Artifacts collected', `${P2.artifacts.size} / ${ARTIFACT_IDS.length}`],
      ['🦌 Creatures discovered', `${P2.journalCreatures()} / ${JOURNAL_CREATURES.length}`], ['🌍 Biomes discovered', `${P2.biomes.size} / ${BIOME_IDS.length}`],
      ['📜 Lore read', `${P2.lore.size} / ${LORE.length}`], ['🪵 Resources gathered', s.resourcesGathered],
      ['🏗️ Structures built', s.structuresBuilt], ['🛠️ Items crafted', s.itemsCrafted], ['🏆 Achievements', `${P2.achievements.size} / ${ACHIEVEMENTS.length}`],
      ['👣 Distance travelled', U.formatDistance(s.distance)], ['🏊 Distance swum', U.formatDistance(s.distanceSwum)], ['🪁 Distance glided', U.formatDistance(s.distanceGlided)],
      ['⛵ Distance sailed', U.formatDistance(s.distanceSailed)], ['⛰️ Highest altitude', `${Math.round(s.maxHeight)} m`],
      ['⚔️ Creatures defeated', s.creaturesDefeated], ['👑 Guardians defeated', s.bossesDefeated], ['🧰 Chests opened', s.chestsOpened],
      ['🎣 Fish caught', s.fishCaught], ['🌾 Crops harvested', s.cropsHarvested], ['💀 Deaths', s.deaths], ['📅 Days survived', g.day - 1],
      ['🌱 World seed', g.seed],
    ];
  }

  renderStats() {
    return `<div class="scroll"><div class="stat-grid">${this.statRows().map(([k, v]) => `<div class="stat"><span>${k}</span><b>${U.escape(String(v))}</b></div>`).join('')}</div>
      <div class="muted pad">World: <b>${U.escape(this.game.worldName)}</b> · Seed <b>${this.game.seed}</b> <button class="btn small" data-act="copyseed">Copy seed</button></div></div>`;
  }

  /* ---------------------------------------------------------------- pause / settings */
  renderPausePanel() {
    const g = this.game;
    return `<div class="pause">
      <div class="logo small">${GAME_TITLE}</div>
      <div class="muted">${U.escape(g.worldName)} · Seed ${g.seed} · Day ${g.day}</div>
      <div class="menu-buttons">
        <button class="btn big primary" data-act="resume">▶ Resume</button>
        <button class="btn big" data-act="save">💾 Save World</button>
        <button class="btn big" data-act="openjournal">📖 Journal & Stats</button>
        <button class="btn big" data-act="opensettings">⚙️ Settings</button>
        <button class="btn big" data-act="opencontrols">⌨️ Controls</button>
        <button class="btn big" data-act="quit">🏠 Save & Quit to Menu</button>
      </div>
      <div class="muted small">Last saved: ${g.lastSaved ? U.formatDate(g.lastSaved) : 'never'} · Autosave every ${CONFIG.AUTOSAVE_INTERVAL}s</div>
    </div>`;
  }

  settingsHTML() {
    const S = SETTINGS;
    const range = (key, label, min, max, step, fmt) => `<label class="setting"><span>${label}</span><input type="range" data-set="${key}" min="${min}" max="${max}" step="${step}" value="${S[key]}"><em>${fmt ? fmt(S[key]) : S[key]}</em></label>`;
    const check = (key, label) => `<label class="setting"><span>${label}</span><input type="checkbox" data-set="${key}" ${S[key] ? 'checked' : ''}><em></em></label>`;
    const pct = (v) => `${Math.round(v * 100)}%`;
    return `<div class="settings-grid">
      <div><div class="section-title">Graphics</div>
        ${range('viewDistance', 'View distance', 3, 9, 1, (v) => `${v} chunks`)}
        ${range('renderScale', 'Render scale', 0.5, 1, 0.05, pct)}
        ${check('shadows', 'Shadows')}
        <label class="setting"><span>Shadow quality</span><select data-set="shadowRes">${[1024, 2048, 4096].map((r) => `<option value="${r}" ${S.shadowRes === r ? 'selected' : ''}>${r === 1024 ? 'Low' : r === 2048 ? 'Medium' : 'High'}</option>`).join('')}</select><em></em></label>
        ${range('grassDensity', 'Grass & flowers', 0, 1.5, 0.1, pct)}
        ${check('clouds', 'Clouds')}
        ${range('fov', 'Field of view', 55, 100, 1, (v) => `${v}°`)}
        ${check('showFPS', 'Show FPS')}
      </div>
      <div><div class="section-title">Audio</div>
        ${range('masterVolume', 'Master', 0, 1, 0.05, pct)}
        ${range('musicVolume', 'Music', 0, 1, 0.05, pct)}
        ${range('sfxVolume', 'Effects', 0, 1, 0.05, pct)}
        ${range('ambientVolume', 'Ambience', 0, 1, 0.05, pct)}
        <div class="section-title">Gameplay</div>
        ${range('mouseSensitivity', 'Mouse sensitivity', 0.2, 3, 0.1, (v) => v.toFixed(1))}
        ${check('invertY', 'Invert mouse Y')}
        ${range('dayLengthMinutes', 'Day length', 8, 60, 1, (v) => `${v} min`)}
      </div>
    </div>`;
  }

  renderSettingsPanel() {
    return `${this.tabs('settings', [['settings', '⚙️ Settings']])}<div class="scroll">${this.settingsHTML()}${this.adminHTML()}<div class="center pad"><button class="btn" data-act="resetsettings">Restore defaults</button> <button class="btn primary" data-act="back">Back</button></div></div>`;
  }

  adminHTML() {
    const g = this.game, A = g.admin;
    if (!A.unlocked) {
      return `<div class="admin-box"><div class="section-title">🔒 Admin</div>
        <div class="admin-row"><input type="password" class="admin-pw" placeholder="Admin password" autocomplete="off">
        <button class="btn" data-act="adminunlock">Unlock</button></div>
        ${this.adminError ? '<div class="admin-err">Incorrect password.</div>' : ''}</div>`;
    }
    if (g.state === 'menu') return '<div class="admin-box"><div class="section-title">🛠️ Admin</div><div class="muted">Load a world to use the admin tools.</div></div>';
    const check = (key, label) => `<label class="setting"><span>${label}</span><input type="checkbox" data-admin="${key}" ${A[key] ? 'checked' : ''}><em></em></label>`;
    const items = Object.keys(ITEMS).sort((a, b) => ITEMS[a].name.localeCompare(ITEMS[b].name));
    const btn = (a, label, arg) => `<button class="btn" data-act="admin" data-a="${a}"${arg !== undefined ? ` data-arg="${arg}"` : ''}>${label}</button>`;
    return `<div class="admin-box"><div class="section-title">🛠️ Admin</div>
      <div class="settings-grid">
        <div>
          ${check('god', 'God mode')}
          ${check('infiniteStamina', 'Infinite stamina')}
          ${check('fly', 'Fly (Space up · C down)')}
          ${check('revealMap', 'Reveal landmarks on map')}
          <label class="setting"><span>Move speed</span><input type="range" data-admin="speed" min="1" max="5" step="0.5" value="${A.speed}"><em>${A.speed}×</em></label>
          <div class="admin-row">${btn('heal', '❤️ Heal')}${btn('kp', '💡 +25 KP')}${btn('techall', '🔓 Unlock all tech')}</div>
        </div>
        <div>
          <div class="admin-row"><select class="admin-item">${items.map((id) => `<option value="${id}">${ITEMS[id].icon} ${U.escape(ITEMS[id].name)}</option>`).join('')}</select>
            <input type="number" class="admin-qty" value="10" min="1" max="999">${btn('give', 'Give')}</div>
          <div class="admin-row">${btn('resources', '🪵 Resource pack (30 of each)')}</div>
          <div class="admin-row">${ADMIN_TIMES.map(([label, h]) => btn('time', label, h)).join('')}</div>
          <div class="admin-row"><select class="admin-weather">${Object.keys(WEATHER_TYPES).map((w) => `<option value="${w}" ${g.weather.type === w ? 'selected' : ''}>${WEATHER_TYPES[w].icon} ${WEATHER_TYPES[w].name}</option>`).join('')}</select>${btn('weather', 'Set weather')}</div>
          <div class="admin-row">${btn('waypoint', '📍 Teleport to waypoint')}${btn('spawn', '🏠 Teleport to spawn')}</div>
        </div>
      </div>
      <div class="admin-row">${btn('lock', '🔒 Lock admin')}</div></div>`;
  }

  renderControlsPanel() {
    const rows = [
      ['W A S D', 'Move'], ['Mouse', 'Look around'], ['Shift', 'Sprint'], ['Caps Lock', 'Toggle walk'], ['Space', 'Jump · swim up · glide in mid-air (with glider) · double-jump (Aether Leap)'],
      ['C', 'Crouch (sneak up on animals) · dive while swimming · fold glider'], ['E', 'Interact · talk · open · enter · disembark'], ['F', 'Gather resources · fish (holding a rod)'],
      ['Left click', 'Attack · cast with a staff'], ['Right click / G', 'Use held item (eat, equip, deploy)'], ['1 – 9', 'Select hotbar slot'], ['Mouse wheel', 'Zoom camera'],
      ['F / hold left click', 'Mine the block you aim at (in the Deep)'], ['Right click', 'Place a block — stone, wood, bricks, torches (in the Deep)'],
      ['Q', 'Enter build mode / place structure'], ['R', 'Rotate structure (Shift+R fine)'], ['T', 'Change structure colour'], ['X', 'Deconstruct (50% refund)'],
      ['Z / V / wheel', 'Switch blueprint'], ['I', 'Inventory'], ['B', 'Build menu'], ['K', 'Technology'], ['M', 'World map'], ['Tab', 'Objectives'], ['J', 'Journal'], ['Esc', 'Pause / close'],
    ];
    return `${this.tabs('controls', [['controls', '⌨️ Controls']])}<div class="scroll"><div class="controls-grid">${rows.map(([k, v]) => `<div class="ctrl"><kbd>${k}</kbd><span>${v}</span></div>`).join('')}</div>
      <div class="center pad"><button class="btn primary" data-act="back">Back</button></div></div>`;
  }

  renderDeathPanel() {
    const g = this.game;
    const sp = g.spawnPoint;
    return `<div class="death"><div class="death-title">You have fallen</div><div class="muted">Defeated by ${U.escape(this.deathCause || 'misfortune')}.</div>
      <div class="muted small">Your belongings are safe. You will awaken at your ${sp.kind === 'bed' ? 'bed' : sp.kind === 'campfire' ? 'campfire' : 'starting point'}.</div>
      <div class="menu-buttons"><button class="btn big primary" data-act="respawn">Awaken</button></div></div>`;
  }

  renderCompletionPanel() {
    const g = this.game;
    return `<div class="completion">
      <div class="c-crown">👑</div>
      <div class="logo">Aetherwild Complete</div>
      <div class="c-sub">You have walked every road, read every word and gathered every relic. The world knows your name.</div>
      <div class="stat-grid compact">${this.statRows().filter((r) => ['⏱️ Playtime', '🗺️ Realm explored', '🧭 Locations discovered', '✨ Artifacts collected', '🦌 Creatures discovered', '🪵 Resources gathered', '🏗️ Structures built', '🏆 Achievements', '👣 Distance travelled', '🌱 World seed'].includes(r[0])).map(([k, v]) => `<div class="stat"><span>${k}</span><b>${U.escape(String(v))}</b></div>`).join('')}</div>
      <div class="menu-buttons row">
        <button class="btn big primary" data-act="continue">🌄 Continue Exploring</button>
        <button class="btn big" data-act="newworld">🌱 Create New World</button>
        <button class="btn big" data-act="quit">🏠 Return to Main Menu</button>
      </div>
    </div>`;
  }

  showDeath(source) {
    this.deathCause = source;
    this.game.releasePointer();
    setTimeout(() => { if (this.game.player.dead) this.openPanel('death'); }, 1400);
  }

  showCompletion() {
    const g = this.game;
    g.audio.play('victory');
    setTimeout(() => {
      if (g.state !== 'playing') return;
      g.building.toggle(false);
      this.openPanel('completion');
    }, 2500);
  }

  /* ================================================================ dialogs */
  openDialog(html, data) {
    this.dialogInner.innerHTML = html;
    this.dialog.classList.remove('hidden');
    this.dialogData = data || null;
    if (this.game.state === 'playing') this.game.releasePointer();
  }

  showLore(entry, idx, fresh) {
    const P2 = this.game.progression;
    this.openDialog(`<div class="lore-dialog">
      <div class="lore-head">📜 ${fresh ? 'New Inscription' : 'Inscription'}</div>
      <div class="lore-title">${U.escape(entry.title)}</div>
      <div class="lore-text">${U.escape(entry.text)}</div>
      <div class="muted small">${P2.lore.size} / ${LORE.length} inscriptions recorded in your journal${fresh ? ' · +2 💡' : ''}</div>
      <div class="center"><button class="btn primary" data-act="dclose">Close</button></div></div>`);
  }

  showNPCDialog(a) {
    const g = this.game, npc = a.npc;
    const rng = new RNG(hashString(npc.id) + g.day * 13 + Math.floor(g.hours));
    const pl = g.player;
    let hint = '';
    const near = g.landmarks.nearby(pl.pos.x, pl.pos.z, 1600).filter((d) => !g.progression.landmarks.has(d.id));
    if (near.length) {
      near.sort((x, y) => U.dist2(pl.pos.x, pl.pos.z, x.x, x.z) - U.dist2(pl.pos.x, pl.pos.z, y.x, y.z));
      const d = near[rng.int(0, Math.min(2, near.length - 1))];
      const dist = Math.hypot(d.x - pl.pos.x, d.z - pl.pos.z);
      hint = `Travellers speak of a ${LANDMARK_TYPES[d.type].name.toLowerCase()} about ${dist < 1000 ? Math.round(dist / 50) * 50 + ' metres' : (dist / 1000).toFixed(1) + ' km'} to the ${dirWord(headingOf(d.x - pl.pos.x, d.z - pl.pos.z))}.`;
    }
    let body = '';
    let acts = '';
    if (npc.kind === 'merchant') {
      body = `"Welcome, welcome! Finest goods this side of the mountains. Coin speaks, friend."`;
      acts = `<button class="btn primary" data-act="trade">🪙 Trade</button>`;
    } else if (npc.kind === 'elder') {
      body = `"Ah, a seeker. Sit, and I will tell you what the old stones remember."`;
      acts = `<button class="btn primary" data-act="legend">📜 Ask about legends</button>`;
    } else {
      body = `"${rng.pick(VILLAGER_LINES)}"`;
    }
    if (hint) acts += `<button class="btn" data-act="hint" data-hint="${U.escape(hint)}">🧭 Ask for directions</button>`;
    this.openDialog(`<div class="npc-dialog">
      <div class="npc-name">${npc.kind === 'merchant' ? '🧺' : npc.kind === 'elder' ? '🧓' : '🧑'} ${U.escape(npc.name)}</div>
      <div class="npc-text" id="npc-text">${U.escape(body)}</div>
      <div class="npc-acts">${acts}<button class="btn" data-act="dclose">Farewell</button></div></div>`, { npc: a });
  }

  renderTrade() {
    const g = this.game, inv = g.inventory, gold = inv.count('gold_coin');
    const buy = MERCHANT_STOCK.map(([id, price]) => `<div class="trade-row" data-tip="item:${id}">${itemIcon(id)}<span>${ITEMS[id].name}</span><b>${price} 🪙</b><button class="btn small" data-act="buy" data-id="${id}" data-p="${price}" ${gold >= price ? '' : 'disabled'}>Buy</button></div>`).join('');
    const sellable = Object.keys(MERCHANT_BUYS).filter((id) => inv.count(id) > 0);
    const sell = sellable.length ? sellable.map((id) => `<div class="trade-row" data-tip="item:${id}">${itemIcon(id)}<span>${ITEMS[id].name} ×${inv.count(id)}</span><b>${MERCHANT_BUYS[id]} 🪙</b><button class="btn small" data-act="sell" data-id="${id}">Sell</button></div>`).join('') : '<div class="muted pad">Nothing the merchant wants. Gems, pearls, relics and treasures sell well.</div>';
    this.openDialog(`<div class="trade">
      <div class="npc-name">🧺 Trading — you have <b>${gold}</b> 🪙</div>
      <div class="trade-cols"><div><div class="section-title">Buy</div>${buy}</div><div><div class="section-title">Sell</div>${sell}</div></div>
      <div class="center"><button class="btn primary" data-act="dclose">Done</button></div></div>`, this.dialogData);
  }

  showPortals(from) {
    const g = this.game;
    const list = g.building.portals().filter((s) => s.id !== from.id);
    const rows = list.length ? list.map((s) => `<div class="trade-row"><span>🌀 Portal Stone</span><span class="muted">${U.formatDistance(Math.hypot(s.x - from.x, s.z - from.z))} ${dirWord(headingOf(s.x - from.x, s.z - from.z))} · (${Math.round(s.x)}, ${Math.round(s.z)})</span><button class="btn small primary" data-act="portal" data-id="${s.id}">Travel</button></div>`).join('')
      : '<div class="muted pad">Build another Portal Stone somewhere else to link them together.</div>';
    this.openDialog(`<div class="trade"><div class="npc-name">🌀 Portal Network</div>${rows}<div class="center"><button class="btn" data-act="dclose">Close</button></div></div>`);
  }

  onDialogClick(e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const g = this.game, act = t.dataset.act, inv = g.inventory;
    g.audio.play('ui');
    if (act === 'dclose') this.closeDialog();
    else if (act === 'trade') this.renderTrade();
    else if (act === 'legend') { this.closeDialog(true); g.progression.readLore('npc:' + this.dialogData.npc.npc.id, null); }
    else if (act === 'hint') { const el = this.dialogInner.querySelector('#npc-text'); if (el) el.textContent = `"${t.dataset.hint}"`; t.remove(); }
    else if (act === 'buy') {
      const id = t.dataset.id, p = +t.dataset.p;
      if (inv.count('gold_coin') >= p) { inv.remove('gold_coin', p); inv.add(id, 1, { source: 'trade' }); g.progression.stats.tradesMade++; g.audio.play('trade'); }
      this.renderTrade();
    } else if (act === 'sell') {
      const id = t.dataset.id;
      if (inv.remove(id, 1)) { inv.add('gold_coin', MERCHANT_BUYS[id], { silent: true }); g.progression.stats.tradesMade++; g.audio.play('trade'); }
      this.renderTrade();
    } else if (act === 'portal') {
      const s = g.building.structures.find((x) => x.id === +t.dataset.id);
      this.closeDialog();
      if (s) g.teleport(s.x + Math.sin(s.rot) * 2.4, s.y, s.z + Math.cos(s.rot) * 2.4);
    }
  }

  /* ================================================================ panel events */
  onPanelClick(e) {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const g = this.game, act = t.dataset.act, inv = g.inventory;
    if (act !== 'slot') g.audio.play('ui');
    switch (act) {
      case 'close': if (g.state === 'paused') this.openPanel('pause'); else this.closeAll(); break;
      case 'tab': this.tab[t.dataset.panel] = t.dataset.tab; this.renderPanel(); break;
      case 'slot': {
        const i = +t.dataset.slot;
        if (e.shiftKey && inv.slots[i]) { // quick move between hotbar and pack
          const target = i < 9 ? inv.slots.findIndex((s, k) => k >= 9 && !s) : inv.slots.findIndex((s, k) => k < 9 && !s);
          if (target >= 0) inv.swap(i, target);
        } else this.selectedSlot = this.selectedSlot === i ? null : i;
        this.renderPanel();
        break;
      }
      case 'equip': if (this.selectedSlot !== null) { inv.equipFromSlot(this.selectedSlot); this.selectedSlot = null; this.renderPanel(); } break;
      case 'use': if (this.selectedSlot !== null) { inv.useSlot(this.selectedSlot); if (!inv.slots[this.selectedSlot]) this.selectedSlot = null; if (this.modal) this.renderPanel(); } break;
      case 'drop': if (this.selectedSlot !== null) { inv.drop(this.selectedSlot); this.selectedSlot = null; this.renderPanel(); } break;
      case 'tohotbar': {
        const target = inv.slots.findIndex((s, k) => k < 9 && !s);
        inv.swap(this.selectedSlot, target >= 0 ? target : inv.selected);
        this.selectedSlot = null; this.renderPanel();
        break;
      }
      case 'unequip': inv.unequip(t.dataset.eq); this.renderPanel(); break;
      case 'craftcat': this.craftCat = t.dataset.cat; this.renderPanel(); break;
      case 'craft': case 'craft5': {
        const r = RECIPES.find((x) => x.id === t.dataset.r);
        if (r) g.crafting.craft(r, act === 'craft5' ? 5 : 1);
        this.renderPanel();
        break;
      }
      case 'unlock': g.crafting.unlockTech(t.dataset.t); this.renderPanel(); break;
      case 'blueprint': {
        if (g.interior && !g.interior.isDeep) { this.toast('You cannot build underground.', 'warn'); break; }
        this.closeAll();
        g.building.toggle(true);
        g.building.setBlueprint(t.dataset.b);
        break;
      }
      case 'mapcenter': this.mapView.x = g.player.pos.x; this.mapView.z = g.player.pos.z; this.drawWorldMap(); break;
      case 'jsub': this.journalSub = t.dataset.sub; this.renderPanel(); break;
      case 'readlore': { const i = +t.dataset.i; this.showLore(LORE[i], i, false); break; }
      case 'waypoint': this.waypoint = { x: +t.dataset.x, z: +t.dataset.z }; this._mk = null; this.toast('Waypoint set — follow 📍 on your compass.', 'info'); break;
      case 'copyseed': try { navigator.clipboard.writeText(String(g.seed)); this.toast('Seed copied to clipboard.', 'good'); } catch (err) { this.toast(`Seed: ${g.seed}`, 'info'); } break;
      case 'resume': g.resume(); break;
      case 'save': g.saveGame(true); this.renderPanel(); break;
      case 'openjournal': this.openPanel('journal', 'stats'); break;
      case 'opensettings': this.settingsReturn = this.modal; this.adminError = false; this.openPanel('settings'); break;
      case 'opencontrols': this.settingsReturn = this.modal; this.openPanel('controls'); break;
      case 'back':
        if (g.state === 'menu') { this.closeAll(); g.menu.show(); }
        else this.openPanel(this.settingsReturn || 'pause');
        break;
      case 'adminunlock': {
        const pw = this.panel.querySelector('.admin-pw');
        this.adminError = !g.admin.tryUnlock(pw ? pw.value : '');
        if (this.adminError) g.audio.play('error'); else { g.audio.play('unlock'); this.toast('Admin tools unlocked.', 'good'); }
        this.renderPanel();
        break;
      }
      case 'admin': {
        const a = t.dataset.a;
        if (a === 'lock') { g.admin.lock(); this.toast('Admin tools locked.', 'info'); this.renderPanel(); break; }
        let arg = t.dataset.arg, arg2;
        if (a === 'give') { arg = this.panel.querySelector('.admin-item').value; arg2 = this.panel.querySelector('.admin-qty').value; }
        if (a === 'weather') arg = this.panel.querySelector('.admin-weather').value;
        const msg = g.admin.run(a, arg, arg2);
        if (msg) this.toast(msg, 'good');
        g.audio.play('ui');
        break;
      }
      case 'resetsettings':
        Object.assign(SETTINGS, DEFAULT_SETTINGS); saveSettings(); g.applySettings(); this.renderPanel();
        break;
      case 'quit': g.quitToMenu(); break;
      case 'respawn': this.closeAll(); g.respawn(); break;
      case 'continue': this.closeAll(); g.audio.play('ui'); break;
      case 'newworld': g.quitToMenu(() => g.menu.openNewWorld()); break;
      default: break;
    }
  }

  onPanelDblClick(e) {
    const s = e.target.closest('[data-slot]');
    if (!s) return;
    const inv = this.game.inventory, i = +s.dataset.slot;
    if (!inv.slots[i]) return;
    inv.useSlot(i);
    this.selectedSlot = inv.slots[i] ? i : null;
    if (this.modal) this.renderPanel();
  }

  onPanelInput(e) {
    const t = e.target;
    if (t.dataset && t.dataset.admin) {
      const key = t.dataset.admin;
      const v = t.type === 'checkbox' ? t.checked : parseFloat(t.value);
      this.game.admin.setFlag(key, v);
      const em = t.parentElement.querySelector('em');
      if (em && t.type === 'range') em.textContent = `${v}×`;
      return;
    }
    const key = t.dataset && t.dataset.set;
    if (!key) return;
    let v;
    if (t.type === 'checkbox') v = t.checked;
    else if (t.tagName === 'SELECT') v = parseInt(t.value, 10);
    else v = parseFloat(t.value);
    SETTINGS[key] = v;
    const em = t.parentElement.querySelector('em');
    if (em && t.type === 'range') {
      const fmt = { viewDistance: (x) => `${x} chunks`, renderScale: (x) => `${Math.round(x * 100)}%`, grassDensity: (x) => `${Math.round(x * 100)}%`, fov: (x) => `${x}°`, mouseSensitivity: (x) => x.toFixed(1), dayLengthMinutes: (x) => `${x} min` }[key];
      em.textContent = fmt ? fmt(v) : `${Math.round(v * 100)}%`;
    }
    if (e.type === 'change' || t.type !== 'range' || key.includes('Volume') || key === 'fov' || key === 'mouseSensitivity') {
      saveSettings();
      this.game.applySettings(key);
    }
  }

  /* ---------------------------------------------------------------- tooltip */
  onHover(e) {
    const t = e.target.closest('[data-tip]');
    if (!t) return;
    const tip = t.dataset.tip;
    if (tip.startsWith('item:')) {
      const d = ITEMS[tip.slice(5)];
      if (!d) return;
      this.tooltip.innerHTML = `<div class="tt-name">${d.icon} ${U.escape(d.name)}</div><div class="tt-cat cat-${d.cat}">${ITEM_CATEGORIES[d.cat]}</div><div class="tt-desc">${U.escape(d.desc)}</div>${this.itemStats(d)}`;
    } else this.tooltip.textContent = tip;
    this.tooltip.classList.remove('hidden');
    this.moveTooltip(e);
  }

  moveTooltip(e) {
    if (this.tooltip.classList.contains('hidden')) return;
    const r = this.tooltip.getBoundingClientRect();
    let x = e.clientX + 16, y = e.clientY + 16;
    if (x + r.width > window.innerWidth - 8) x = e.clientX - r.width - 12;
    if (y + r.height > window.innerHeight - 8) y = e.clientY - r.height - 12;
    this.tooltip.style.left = `${x}px`; this.tooltip.style.top = `${y}px`;
  }

  /* ================================================================ keys */
  handleKey(e) {
    const g = this.game;
    if (g.state === 'menu') {
      if (e.code === 'Escape') { if (this.modal) { this.closeAll(); g.menu.show(); } else g.menu.back(); }
      return;
    }
    if (g.state !== 'playing' && g.state !== 'paused') return;
    if (g.player.dead) return;
    const code = e.code;
    if (code === 'Escape') {
      if (!this.dialog.classList.contains('hidden')) { this.closeDialog(); return; }
      if (g.building.active) { g.building.toggle(false); return; }
      if (this.modal === 'pause') { g.resume(); return; }
      if (this.modal === 'settings' || this.modal === 'controls') { this.openPanel(this.settingsReturn || 'pause'); return; }
      if (this.modal === 'completion') { this.closeAll(); return; }
      if (g.state === 'paused') { this.openPanel('pause'); return; }
      if (this.modal) { this.closeAll(); return; }
      g.pause();
      return;
    }
    if (this.modal === 'pause' || this.modal === 'settings' || this.modal === 'controls' || this.modal === 'death' || this.modal === 'completion') return;
    if (!this.dialog.classList.contains('hidden')) return;
    const inPanelCrafting = this.modal === 'inventory';
    switch (code) {
      case 'KeyI': this.togglePanel('inventory', 'items'); break;
      case 'KeyB': this.togglePanel('inventory', 'build'); break;
      case 'KeyK': this.togglePanel('inventory', 'tech'); break;
      case 'KeyM': this.togglePanel('map', 'map'); break;
      case 'Tab': this.togglePanel('journal', 'objectives'); break;
      case 'KeyJ': this.togglePanel('journal', 'journal'); break;
      case 'KeyC': if (inPanelCrafting) { this.tab.inventory = 'crafting'; this.renderPanel(); } break;
      default: break;
    }
  }
}
