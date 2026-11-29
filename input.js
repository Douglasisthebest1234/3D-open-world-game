'use strict';
/* =========================================================================
 * input.js — Keyboard, mouse and pointer-lock handling.  Keys are tracked
 * by KeyboardEvent.code so the layout works on any keyboard.  "Pressed"
 * flags last exactly one frame.
 * ========================================================================= */

class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.released = new Set();
    this.mouse = { dx: 0, dy: 0, left: false, right: false, leftPressed: false, rightPressed: false, leftReleased: false, wheel: 0 };
    this.locked = false;
    this.dragging = false;
    this.onLockChange = null;
    this.onKey = null;
    this.enabled = true;

    const typing = (e) => {
      const t = e.target;
      return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };

    window.addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'F1' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyS')) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (this.onKey) this.onKey(e);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
      this.mouse.left = this.mouse.right = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.locked) this.dragging = true;
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; }
      if (e.button === 2) { this.mouse.right = true; this.mouse.rightPressed = true; }
    });
    window.addEventListener('mouseup', (e) => {
      if (!e.buttons) this.dragging = false;
      if (e.button === 0) { if (this.mouse.left) this.mouse.leftReleased = true; this.mouse.left = false; }
      if (e.button === 2) this.mouse.right = false;
    });
    window.addEventListener('mousemove', (e) => {
      // Locked: free look.  Unlocked: drag on the canvas to look (fallback when pointer lock is unavailable).
      if (!this.locked && !this.dragging) return;
      const mx = U.clamp(e.movementX || 0, -250, 250), my = U.clamp(e.movementY || 0, -250, 250);
      this.mouse.dx += mx;
      this.mouse.dy += my;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (this.locked || e.target === this.canvas) this.mouse.wheel += Math.sign(e.deltaY);
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.mouse.left = false; this.mouse.right = false; }
      if (this.onLockChange && was !== this.locked) this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => {
      // Lock refused (no user gesture, embedded frame...): stay unlocked; the HUD shows a "click to look" hint.
      this.locked = false;
    });
  }

  requestLock() {
    if (this.locked) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { /* user gesture needed; ignore */ });
    } catch (e) { /* ignore */ }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  isDown(code) { return this.enabled && this.down.has(code); }
  wasPressed(code) { return this.enabled && this.pressed.has(code); }

  /* Called at the end of every frame. */
  endFrame() {
    this.pressed.clear();
    this.released.clear();
    this.mouse.dx = 0; this.mouse.dy = 0;
    this.mouse.leftPressed = false; this.mouse.rightPressed = false; this.mouse.leftReleased = false;
    this.mouse.wheel = 0;
  }
}
