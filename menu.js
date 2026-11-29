'use strict';
/* =========================================================================
 * menu.js — The animated main menu.  Behind the menu a live procedural
 * world streams in while the camera glides over it on a cinematic flight
 * path.  Screens: main, new world, load world, settings and exit.
 * ========================================================================= */

class Menu {
  constructor(game) {
    this.game = game;
    this.root = U.el('menu');
    this.screen = 'main';
    this.fly = { x: 0, z: 0, y: 60, heading: 0.6, t: 0, look: new THREE.Vector3() };
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.root.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target && e.target.id === 'nw-seed') this.createWorld();
    });
  }

  show() {
    this.root.classList.remove('hidden');
    this.render('main');
  }

  hide() { this.root.classList.add('hidden'); }

  back() { if (this.screen !== 'main') this.render('main'); }

  render(screen) {
    this.screen = screen;
    const saves = this.game.saves.list();
    let body = '';
    if (screen === 'main') {
      const latest = saves[0];
      body = `<div class="menu-main">
        <div class="logo">${GAME_TITLE}</div>
        <div class="tagline">An endless spring awaits</div>
        <div class="menu-buttons">
          <button class="btn big primary" data-act="play">▶ ${latest ? 'Continue' : 'Play'}</button>
          ${latest ? `<div class="muted small play-sub">${U.escape(latest.name)} · Day ${latest.day || 1} · ${U.formatDuration(latest.playtime || 0)}</div>` : ''}
          <button class="btn big" data-act="new">🌱 New World</button>
          <button class="btn big" data-act="load" ${saves.length ? '' : 'disabled'}>📂 Load World${saves.length ? ` (${saves.length})` : ''}</button>
          <button class="btn big" data-act="settings">⚙️ Settings</button>
          <button class="btn big" data-act="exit">🚪 Exit</button>
        </div>
        ${this.game.saves.available ? '' : '<div class="warn-box">Browser storage is unavailable, so worlds cannot be saved in this session.</div>'}
        <div class="menu-foot">v${CONFIG.VERSION} · WASD move · Mouse look · E interact · F gather · Q build · I inventory · M map · Tab objectives</div>
      </div>`;
    } else if (screen === 'new') {
      const suggested = this.suggestName();
      body = `<div class="menu-card">
        <div class="card-title">🌱 Create a New World</div>
        <label class="field"><span>World name</span><input id="nw-name" type="text" maxlength="32" value="${U.escape(suggested)}"></label>
        <label class="field"><span>Seed <em class="muted">(number or any text — leave empty for random)</em></span>
          <div class="field-row"><input id="nw-seed" type="text" maxlength="40" placeholder="Random"><button class="btn" data-act="randseed" title="Random seed">🎲</button></div></label>
        <div class="muted small">Every seed creates a unique, infinite world. Share a seed to explore the same world as a friend.</div>
        <div class="card-acts"><button class="btn" data-act="back">Back</button><button class="btn primary" data-act="create">Create World</button></div>
      </div>`;
    } else if (screen === 'load') {
      body = `<div class="menu-card wide">
        <div class="card-title">📂 Load World</div>
        <div class="save-list">${saves.length ? saves.map((s) => `
          <div class="save">
            <div class="save-main"><div class="save-name">${U.escape(s.name)}</div>
              <div class="save-meta">Seed ${s.seed} · Day ${s.day || 1} · ${U.formatDuration(s.playtime || 0)} played · ${((s.exploration || 0)).toFixed(1)}% explored · ✨ ${s.artifacts || 0}/${ARTIFACT_IDS.length}${s.completed ? ' · 👑 Complete' : ''}</div>
              <div class="save-meta muted">Last played ${U.formatDate(s.updated)}</div></div>
            <div class="save-acts"><button class="btn primary" data-act="loadid" data-id="${s.id}">Load</button><button class="btn danger" data-act="del" data-id="${s.id}" title="Delete world">🗑</button></div>
          </div>`).join('') : '<div class="muted pad">No saved worlds yet.</div>'}</div>
        <div class="card-acts"><button class="btn" data-act="back">Back</button></div>
      </div>`;
    } else if (screen === 'confirmdel') {
      const s = saves.find((x) => x.id === this.pendingDelete);
      body = `<div class="menu-card"><div class="card-title">Delete world?</div>
        <div class="pad">“${U.escape(s ? s.name : '')}” will be permanently deleted. This cannot be undone.</div>
        <div class="card-acts"><button class="btn" data-act="load">Cancel</button><button class="btn danger" data-act="delyes">Delete</button></div></div>`;
    } else if (screen === 'exit') {
      body = `<div class="menu-card"><div class="card-title">Thanks for playing ${GAME_TITLE}!</div>
        <div class="pad muted">Your worlds are saved in this browser. You can close this tab at any time.</div>
        <div class="card-acts"><button class="btn primary" data-act="back">Return to Menu</button></div></div>`;
    } else if (screen === 'loading') {
      body = `<div class="menu-card"><div class="card-title">${U.escape(this.loadingText || 'Preparing world…')}</div><div class="spinner"></div></div>`;
    }
    this.root.innerHTML = `<div class="menu-vignette"></div>${body}`;
    if (screen === 'new') { const el = this.root.querySelector('#nw-name'); if (el) el.select(); }
  }

  suggestName() {
    const a = ['Verdant', 'Whispering', 'Sunlit', 'Hidden', 'Golden', 'Misty', 'Blooming', 'Wild', 'Silver', 'Emerald', 'Gentle', 'Crystal'];
    const b = ['Vale', 'Meadows', 'Isles', 'Highlands', 'Reach', 'Hollow', 'Shores', 'Glade', 'Frontier', 'Expanse', 'Wilds', 'Haven'];
    return `${a[Math.floor(Math.random() * a.length)]} ${b[Math.floor(Math.random() * b.length)]}`;
  }

  openNewWorld() { this.show(); this.render('new'); }

  createWorld() {
    const name = (this.root.querySelector('#nw-name').value || '').trim() || this.suggestName();
    const seedStr = this.root.querySelector('#nw-seed').value;
    const seed = U.parseSeed(seedStr);
    this.startLoading('Shaping the land…', () => this.game.newGame(seed, name));
  }

  startLoading(text, fn) {
    this.loadingText = text;
    this.render('loading');
    this.game.audio.init();
    // Let the loading card paint before the synchronous world build.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      try { fn(); } catch (err) {
        console.error(err);
        this.render('main');
        this.game.ui.toast('Something went wrong while loading: ' + err.message, 'warn');
      }
    }));
  }

  onClick(e) {
    const t = e.target.closest('[data-act]');
    if (!t || t.disabled) return;
    const g = this.game;
    g.audio.init();
    g.audio.play('ui');
    switch (t.dataset.act) {
      case 'play': {
        const latest = g.saves.latest();
        if (latest) this.startLoading('Returning to your world…', () => g.loadGame(latest.id));
        else this.startLoading('Shaping the land…', () => g.newGame(U.randomSeed(), this.suggestName()));
        break;
      }
      case 'new': this.render('new'); break;
      case 'load': this.render('load'); break;
      case 'settings': this.hide(); g.ui.openPanel('settings'); break;
      case 'exit':
        try { window.close(); } catch (err) { /* ignore */ }
        this.render('exit');
        break;
      case 'back': this.render('main'); break;
      case 'randseed': this.root.querySelector('#nw-seed').value = String(U.randomSeed()); break;
      case 'create': this.createWorld(); break;
      case 'loadid': { const id = t.dataset.id; this.startLoading('Returning to your world…', () => g.loadGame(id)); break; }
      case 'del': this.pendingDelete = t.dataset.id; this.render('confirmdel'); break;
      case 'delyes': g.saves.remove(this.pendingDelete); this.pendingDelete = null; this.render(g.saves.list().length ? 'load' : 'main'); break;
      default: break;
    }
  }

  /* ---------------------------------------------------------------- flyover */
  resetFlight(seed) {
    const rng = new RNG(seed ^ 0x9e37);
    this.fly.x = rng.range(-200, 200);
    this.fly.z = rng.range(-200, 200);
    this.fly.heading = rng.next() * Math.PI * 2;
    this.fly.t = 0;
    this.fly.y = Math.max(this.game.terrain.height(this.fly.x, this.fly.z), 0) + 45;
    this.fly.look.set(this.fly.x + Math.sin(this.fly.heading) * 60, this.fly.y - 15, this.fly.z + Math.cos(this.fly.heading) * 60);
    this.noise = new Simplex(seed ^ 0x1357);
  }

  update(dt) {
    const g = this.game, f = this.fly, T = g.terrain;
    if (!T) return;
    f.t += dt;
    const turn = this.noise.noise2(f.t * 0.03, 3.1) * 0.35;
    f.heading += turn * dt;
    const speed = 16;
    f.x += Math.sin(f.heading) * speed * dt;
    f.z += Math.cos(f.heading) * speed * dt;
    // Look ahead to avoid mountains.
    let ahead = 0;
    for (const d of [0, 30, 70, 120]) ahead = Math.max(ahead, T.height(f.x + Math.sin(f.heading) * d, f.z + Math.cos(f.heading) * d));
    const targetY = Math.max(ahead, 0) + 32 + Math.sin(f.t * 0.11) * 10;
    f.y = U.damp(f.y, targetY, 0.6, dt);
    const cam = g.camera;
    cam.position.set(f.x, f.y, f.z);
    const lx = f.x + Math.sin(f.heading + Math.sin(f.t * 0.07) * 0.5) * 70;
    const lz = f.z + Math.cos(f.heading + Math.sin(f.t * 0.07) * 0.5) * 70;
    const ly = Math.max(T.height(lx, lz), 0) + 10;
    f.look.x = U.damp(f.look.x, lx, 1.2, dt); f.look.y = U.damp(f.look.y, ly, 1.2, dt); f.look.z = U.damp(f.look.z, lz, 1.2, dt);
    cam.lookAt(f.look);
    if (Math.abs(cam.fov - 62) > 0.1) { cam.fov = 62; cam.updateProjectionMatrix(); }
  }
}
