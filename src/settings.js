const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  visible: true,
  snowing: true,
  intensity: 'normal', // light | normal | heavy | blizzard
  wind: 'light', // none | light | strong
  windowSnow: true,
  plow: true,
  snowman: true,
  mouse: true,
  hideFullscreen: true,
  saver: false,
  face: false,
  groundMode: 'auto', // auto | bottom | dock
  dockWidth: 0.5,
  originalWallpaper: null,
  wallpaperApplied: false,
  firstRun: true,
};

const file = () => path.join(app.getPath('userData'), 'ayarlar.json');

function load() {
  try {
    return Object.assign({}, DEFAULTS, JSON.parse(fs.readFileSync(file(), 'utf8')));
  } catch (_) {
    return Object.assign({}, DEFAULTS);
  }
}

function save(s) {
  try {
    fs.mkdirSync(path.dirname(file()), { recursive: true });
    fs.writeFileSync(file(), JSON.stringify(s, null, 2));
  } catch (_) { /* yoksay */ }
}

module.exports = { load, save, DEFAULTS };
