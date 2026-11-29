'use strict';
/* =========================================================================
 * config.js — Engine constants and persisted player settings.
 * ========================================================================= */

const GAME_TITLE = 'Aetherwild';

const CONFIG = {
  VERSION: '1.0.0',
  CHUNK_SIZE: 64,
  RES_HIGH: 32,
  RES_LOW: 10,
  HIGH_LOD_RADIUS: 2,
  DETAIL_RADIUS: 2,
  GRASS_RADIUS: 1,
  WATER_LEVEL: 0,
  GRAVITY: 26,
  LANDMARK_CELL: 320,
  REALM_RADIUS: 24,
  INTERIOR_Y: -3000,
  AUTOSAVE_INTERVAL: 90,
  MAX_ANIMALS: 38,
  WILDLIFE_RADIUS: 3,
  START_HOUR: 8.5,
  MAX_OXYGEN: 18,
};

const DEFAULT_SETTINGS = {
  viewDistance: 5,
  shadows: true,
  shadowRes: 2048,
  grassDensity: 1,
  mouseSensitivity: 1,
  invertY: false,
  fov: 70,
  masterVolume: 0.8,
  musicVolume: 0.35,
  sfxVolume: 0.8,
  ambientVolume: 0.7,
  showFPS: false,
  renderScale: 1,
  dayLengthMinutes: 24,
  clouds: true,
};

const SETTINGS = Object.assign({}, DEFAULT_SETTINGS);

(function loadSettings() {
  try {
    const raw = localStorage.getItem('aetherwild_settings');
    if (raw) Object.assign(SETTINGS, JSON.parse(raw));
  } catch (e) { /* storage unavailable: keep defaults */ }
})();

function saveSettings() {
  try { localStorage.setItem('aetherwild_settings', JSON.stringify(SETTINGS)); } catch (e) { /* ignore */ }
}
