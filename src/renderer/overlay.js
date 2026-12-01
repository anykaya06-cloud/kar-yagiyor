(function () {
  'use strict';
  const canvas = document.getElementById('snow');
  let engine = null;
  let pending = { windows: null, ground: null };

  window.snowAPI.on('init', (d) => {
    if (!engine) {
      engine = new window.SnowEngine(canvas, d.settings);
      engine.start();
    } else {
      engine.updateSettings(d.settings);
    }
    engine.resize(window.innerWidth, window.innerHeight);
    engine.setGround(d.ground);
    pending.ground = d.ground;
    if (pending.windows) engine.setWindows(pending.windows);
    engine.setHidden(!!d.hidden);
  });
  window.snowAPI.on('windows', (list) => {
    pending.windows = list;
    if (engine) engine.setWindows(list);
  });
  window.snowAPI.on('settings', (s) => engine && engine.updateSettings(s));
  window.snowAPI.on('cursor', (p) => engine && engine.setCursor(p));
  window.snowAPI.on('clear', () => engine && engine.clearSnow());
  window.snowAPI.on('hidden', (h) => engine && engine.setHidden(h));

  window.addEventListener('resize', () => {
    if (!engine) return;
    engine.resize(window.innerWidth, window.innerHeight);
    if (pending.ground) engine.setGround(pending.ground);
  });

  window.snowAPI.ready();
})();
