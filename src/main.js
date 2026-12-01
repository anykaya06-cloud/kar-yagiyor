/* Kar Yağıyor — ana süreç */
const { app, BrowserWindow, screen, Tray, Menu, ipcMain, nativeImage, globalShortcut, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const { WindowWatcher } = require('./window-watcher');
const store = require('./settings');
const wallpaper = require('./wallpaper');

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';

// Geliştirme: testlerde gerçek ayarlara dokunmamak için ayrı veri klasörü
if (process.env.KAR_USERDATA) app.setPath('userData', process.env.KAR_USERDATA);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

let settings = null;
let tray = null;
let watcher = null;
let cursorTimer = null;
let topTimer = null;
let busy = false;
const overlays = new Map(); // display.id -> { win, display, ready, cursorInside, fullscreen }
let lastWindows = [];

const saveSettings = () => store.save(settings);
const engineSettings = () => ({
  snowing: settings.snowing,
  intensity: settings.intensity,
  wind: settings.wind,
  windowSnow: settings.windowSnow,
  plow: settings.plow,
  snowman: settings.snowman,
  mouse: settings.mouse,
  saver: settings.saver,
});

/* ---------- kardan adam yüzü ---------- */
// Fotoğraf yalnızca bu bilgisayarda, uygulama veri klasöründe durur.
const faceFile = () => path.join(app.getPath('userData'), 'kardan-adam-yuzu.png');
let cropperWin = null;

function readFace() {
  if (!settings.face) return null;
  try {
    return 'data:image/png;base64,' + fs.readFileSync(faceFile()).toString('base64');
  } catch (_) {
    return null;
  }
}

function openCropper() {
  if (cropperWin && !cropperWin.isDestroyed()) {
    cropperWin.show();
    cropperWin.focus();
    return;
  }
  cropperWin = new BrowserWindow({
    width: 780,
    height: 560,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'Kardan Adam Yüzü',
    backgroundColor: '#0e1433',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  cropperWin.setMenu(null);
  cropperWin.loadFile(path.join(__dirname, 'renderer', 'face-cropper.html'));
  cropperWin.once('ready-to-show', () => {
    if (isMac) app.focus({ steal: true });
    cropperWin.show();
    cropperWin.focus();
  });
  cropperWin.on('closed', () => { cropperWin = null; });
}

function setFace(dataUrl) {
  if (dataUrl) {
    fs.mkdirSync(path.dirname(faceFile()), { recursive: true });
    fs.writeFileSync(faceFile(), Buffer.from(dataUrl.split(',')[1], 'base64'));
    settings.face = true;
  } else {
    try { fs.unlinkSync(faceFile()); } catch (_) { /* zaten yok */ }
    settings.face = false;
  }
  saveSettings();
  broadcast('face', dataUrl || null);
  buildMenu();
}

/* ---------- katman pencereleri ---------- */
function overlayBounds(d) {
  const b = d.bounds;
  // Windows'ta tam ekran boyutlu en üst pencere "tam ekran uygulama" sanılmasın diye 1 px kısa
  return { x: b.x, y: b.y, width: b.width, height: isWin ? b.height - 1 : b.height };
}

function groundFor(d) {
  const b = d.bounds, wa = d.workArea;
  const ob = overlayBounds(d);
  const gap = b.y + b.height - (wa.y + wa.height);
  let mode = settings.groundMode;
  if (mode === 'auto') mode = isMac ? 'bottom' : 'taskbar';
  if (mode === 'dock' && gap > 0) {
    const w = b.width * settings.dockWidth;
    return { y: wa.y + wa.height - b.y, x0: (b.width - w) / 2, x1: (b.width + w) / 2 };
  }
  if (mode === 'taskbar' && gap > 0) return { y: wa.y + wa.height - b.y, x0: 0, x1: b.width };
  return { y: ob.height, x0: 0, x1: b.width };
}

function createOverlay(display) {
  const ob = overlayBounds(display);
  const win = new BrowserWindow({
    ...ob,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    enableLargerThanScreen: true,
    backgroundColor: '#00000000',
    ...(isMac ? { type: 'panel' } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });
  win.setIgnoreMouseEvents(true);
  win.setAlwaysOnTop(true, 'screen-saver');
  if (isMac) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'renderer', 'overlay.html'));
  const entry = { win, display, ready: false, cursorInside: false, fullscreen: false };
  overlays.set(display.id, entry);
  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return;
    win.setBounds(ob);
    if (settings.visible) win.showInactive();
  });
  win.on('closed', () => {
    if (overlays.get(display.id) === entry) overlays.delete(display.id);
  });
  return entry;
}

function sendInit(entry) {
  if (!entry.ready || entry.win.isDestroyed()) return;
  entry.win.webContents.send('init', {
    settings: engineSettings(),
    ground: groundFor(entry.display),
    hidden: entry.fullscreen,
    face: readFace(),
  });
  sendWindows(entry);
}

function rebuildOverlays() {
  const displays = screen.getAllDisplays();
  const ids = new Set(displays.map((d) => d.id));
  for (const [id, e] of overlays) {
    if (!ids.has(id)) { e.win.destroy(); overlays.delete(id); }
  }
  for (const d of displays) {
    const e = overlays.get(d.id);
    if (!e) createOverlay(d);
    else {
      e.display = d;
      e.win.setBounds(overlayBounds(d));
      sendInit(e);
    }
  }
}

function broadcast(channel, data) {
  for (const e of overlays.values()) if (e.ready && !e.win.isDestroyed()) e.win.webContents.send(channel, data);
}

/* ---------- açık pencereler ---------- */
function onWindowList(raw) {
  lastWindows = raw.map(([x, y, w, h, id, zoomed]) => {
    let r = { x, y, width: w, height: h };
    if (isWin) r = screen.screenToDipRect(null, r);
    return { id: String(id), x: r.x, y: r.y, w: r.width, h: r.height, zoomed: !!zoomed };
  });
  for (const e of overlays.values()) sendWindows(e);
}

function sendWindows(e) {
  if (!e.ready || e.win.isDestroyed()) return;
  const b = e.display.bounds, wa = e.display.workArea;
  const onThis = lastWindows.filter((w) => w.x < b.x + b.width && w.x + w.w > b.x && w.y < b.y + b.height && w.y + w.h > b.y);
  const top = onThis[0];
  const fullscreen = !!top && top.x <= b.x + 2 && top.y <= b.y + 2 && top.x + top.w >= b.x + b.width - 2 && top.y + top.h >= b.y + b.height - 2;
  const hide = settings.hideFullscreen && fullscreen;
  if (hide !== e.fullscreen) {
    e.fullscreen = hide;
    e.win.webContents.send('hidden', hide);
  }
  e.win.webContents.send(
    'windows',
    onThis.map((w) => ({
      id: w.id,
      x: w.x - b.x,
      y: w.y - b.y,
      w: w.w,
      h: w.h,
      noCap: w.zoomed || (w.y <= wa.y + 2 && w.w >= wa.width - 4),
    }))
  );
}

/* ---------- fare ---------- */
function startCursor() {
  clearInterval(cursorTimer);
  cursorTimer = setInterval(() => {
    if (!settings.visible || !settings.mouse) return;
    const p = screen.getCursorScreenPoint();
    for (const e of overlays.values()) {
      if (!e.ready || e.win.isDestroyed()) continue;
      const b = e.display.bounds;
      const inside = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
      if (inside) e.win.webContents.send('cursor', { x: p.x - b.x, y: p.y - b.y });
      else if (e.cursorInside) e.win.webContents.send('cursor', null);
      e.cursorInside = inside;
    }
  }, 33);
}

/* ---------- görünürlük ---------- */
function setVisible(v) {
  settings.visible = v;
  saveSettings();
  for (const e of overlays.values()) {
    if (e.win.isDestroyed()) continue;
    if (v) e.win.showInactive();
    else e.win.hide();
  }
  if (v) watcher.start(); else watcher.stop();
  buildMenu();
}

function notify(body) {
  try {
    if (Notification.isSupported()) new Notification({ title: 'Kar Yağıyor', body, silent: true }).show();
  } catch (_) { /* yoksay */ }
}

/* ---------- tepsi menüsü ---------- */
function setOpt(key, value) {
  settings[key] = value;
  saveSettings();
  broadcast('settings', engineSettings());
  buildMenu();
}

function radio(label, key, value) {
  return { label, type: 'radio', checked: settings[key] === value, click: () => setOpt(key, value) };
}
function check(label, key, after) {
  return {
    label,
    type: 'checkbox',
    checked: !!settings[key],
    click: (item) => {
      setOpt(key, item.checked);
      if (after) after();
    },
  };
}

async function doWallpaper(fn, okMsg) {
  if (busy) return;
  busy = true;
  buildMenu();
  try {
    await fn(settings, saveSettings);
    notify(okMsg);
  } catch (err) {
    notify('Duvar kağıdı değiştirilemedi: ' + err.message);
  } finally {
    busy = false;
    buildMenu();
  }
}

function buildMenu() {
  if (!tray) return;
  const login = app.getLoginItemSettings().openAtLogin;
  const groundItems = [
    radio('Otomatik', 'groundMode', 'auto'),
    radio(isMac ? 'Ekranın alt kenarı' : 'Ekranın en altı', 'groundMode', 'bottom'),
  ];
  if (isWin) groundItems.splice(1, 0, radio('Görev çubuğunun üstü', 'groundMode', 'taskbar'));
  if (isMac) {
    groundItems.push(radio("Dock'un üstü", 'groundMode', 'dock'));
    groundItems.push({ type: 'separator' });
    for (const [label, v] of [['Dock genişliği %35', 0.35], ['Dock genişliği %50', 0.5], ['Dock genişliği %65', 0.65], ['Dock genişliği %80', 0.8]]) {
      groundItems.push({
        label, type: 'radio', checked: settings.dockWidth === v, enabled: settings.groundMode === 'dock',
        click: () => { settings.dockWidth = v; saveSettings(); for (const e of overlays.values()) sendInit(e); buildMenu(); },
      });
    }
  }
  const afterGround = () => { for (const e of overlays.values()) sendInit(e); };
  for (const it of groundItems) if (it.type === 'radio' && it.label.indexOf('Dock genişliği') !== 0) {
    const orig = it.click;
    it.click = () => { orig(); afterGround(); };
  }

  const menu = Menu.buildFromTemplate([
    { label: '❄  Kar Yağıyor', enabled: false },
    { type: 'separator' },
    { label: settings.visible ? 'Karı Gizle' : 'Karı Göster', accelerator: 'CommandOrControl+Alt+S', click: () => setVisible(!settings.visible) },
    check('Kar yağsın', 'snowing'),
    {
      label: 'Yoğunluk',
      submenu: [radio('Hafif', 'intensity', 'light'), radio('Normal', 'intensity', 'normal'), radio('Yoğun', 'intensity', 'heavy'), radio('Tipi', 'intensity', 'blizzard')],
    },
    { label: 'Rüzgar', submenu: [radio('Yok', 'wind', 'none'), radio('Hafif', 'wind', 'light'), radio('Güçlü', 'wind', 'strong')] },
    { type: 'separator' },
    check('Pencerelerde kar birikmesi', 'windowSnow'),
    check('Kar küreme aracı', 'plow'),
    check('Kardan adamlar', 'snowman'),
    {
      label: 'Kardan adam yüzü',
      submenu: [
        { label: settings.face ? 'Yüzü değiştir…' : 'Fotoğraftan yüz seç…', click: openCropper },
        { label: 'Klasik kardan adama dön', enabled: !!settings.face, click: () => setFace(null) },
      ],
    },
    check('Fare kar tanelerini itsin', 'mouse'),
    check('Tam ekranda gizle', 'hideFullscreen', () => { for (const e of overlays.values()) sendWindows(e); }),
    check('Pil tasarrufu (30 FPS)', 'saver'),
    { label: 'Kar zemini', submenu: groundItems },
    { label: 'Biriken karı temizle', click: () => broadcast('clear') },
    { type: 'separator' },
    {
      label: busy ? 'Duvar kağıdı hazırlanıyor…' : 'Kış duvar kağıdını uygula',
      enabled: !busy,
      click: () => doWallpaper(wallpaper.applyWinter, 'Kış duvar kağıdı uygulandı ✨'),
    },
    {
      label: 'Eski duvar kağıdına dön',
      enabled: !busy && !!(settings.originalWallpaper && settings.originalWallpaper.file),
      click: () => doWallpaper(wallpaper.restore, 'Eski duvar kağıdı geri yüklendi'),
    },
    { type: 'separator' },
    {
      label: 'Bilgisayar açılınca başlat',
      type: 'checkbox',
      checked: login,
      click: (item) => { app.setLoginItemSettings({ openAtLogin: item.checked }); buildMenu(); },
    },
    { label: 'Çıkış', click: () => app.quit() },
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  const assets = path.join(__dirname, '..', 'assets');
  const icon = nativeImage.createFromPath(path.join(assets, isMac ? 'trayTemplate.png' : 'tray.png'));
  if (isMac) icon.setTemplateImage(true);
  tray = new Tray(icon);
  tray.setToolTip('Kar Yağıyor ❄');
  if (isWin) tray.on('click', () => tray.popUpContextMenu());
  buildMenu();
}

/* ---------- başlangıç ---------- */
app.on('second-instance', () => {
  if (!settings.visible) setVisible(true);
  notify('Kar Yağıyor zaten çalışıyor. Ayarlar sistem tepsisindeki kar tanesinde.');
});

app.whenReady().then(() => {
  settings = store.load();
  if (isMac && app.dock) app.dock.hide();
  if (isWin) app.setAppUserModelId('com.karyagiyor.app');

  ipcMain.on('overlay-ready', (ev) => {
    for (const e of overlays.values()) {
      if (e.win.webContents === ev.sender) {
        e.ready = true;
        sendInit(e);
      }
    }
  });

  ipcMain.on('face-save', (ev, dataUrl) => {
    if (!cropperWin || ev.sender !== cropperWin.webContents) return;
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,') || dataUrl.length > 8e6) return;
    setFace(dataUrl);
    cropperWin.close();
    if (!settings.snowman) setOpt('snowman', true);
    notify('Yeni yüz kaydedildi! ⛄ Birazdan bir kardan adamın kafası yuvarlanarak gelecek.');
  });
  ipcMain.on('face-cancel', (ev) => {
    if (cropperWin && ev.sender === cropperWin.webContents) cropperWin.close();
  });

  createTray();
  rebuildOverlays();

  watcher = new WindowWatcher();
  watcher.on('windows', onWindowList);
  if (settings.visible) watcher.start();
  startCursor();

  screen.on('display-added', rebuildOverlays);
  screen.on('display-removed', rebuildOverlays);
  screen.on('display-metrics-changed', rebuildOverlays);

  globalShortcut.register('CommandOrControl+Alt+S', () => setVisible(!settings.visible));

  // Windows'ta başka "her zaman üstte" pencerelerin altında kalmamak için
  if (isWin) {
    topTimer = setInterval(() => {
      if (!settings.visible) return;
      for (const e of overlays.values()) if (!e.win.isDestroyed() && e.win.isVisible()) e.win.moveTop();
    }, 5000);
  }

  // Geliştirme: KAR_FACE_TEST=dosya.png ile yüzü doğrudan ayarlar, KAR_CROPPER=1 kırpma penceresini açar
  if (process.env.KAR_FACE_TEST) {
    setTimeout(() => setFace('data:image/png;base64,' + fs.readFileSync(process.env.KAR_FACE_TEST).toString('base64')), 3000);
  }
  if (process.env.KAR_CROPPER) {
    openCropper();
    setTimeout(async () => {
      if (!cropperWin) return;
      const img = await cropperWin.webContents.capturePage();
      const f = path.join(app.getPath('temp'), 'kar-cropper.png');
      fs.writeFileSync(f, img.toPNG());
      console.log('CROPPER', f);
    }, 4000);
  }

  // Geliştirme: KAR_SHOT=1 ile katmanların görüntüsünü kaydeder
  if (process.env.KAR_SHOT) {
    setInterval(async () => {
      for (const e of overlays.values()) {
        if (!e.ready || e.win.isDestroyed()) continue;
        const img = await e.win.webContents.capturePage();
        const f = path.join(app.getPath('temp'), `kar-shot-${e.display.id}.png`);
        require('fs').writeFileSync(f, img.toPNG());
        console.log('SHOT', f, JSON.stringify(groundFor(e.display)), lastWindows.length);
      }
    }, Number(process.env.KAR_SHOT) * 1000);
  }

  if (settings.firstRun) {
    settings.firstRun = false;
    saveSettings();
    notify(`Kar yağmaya başladı! ❄ Ayarlar için ${isMac ? 'menü çubuğundaki' : 'sistem tepsisindeki'} kar tanesine tıkla. ${isMac ? '⌘' : 'Ctrl'}+Alt+S ile gizle/göster.`);
  }
});

app.on('window-all-closed', (e) => e.preventDefault());

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  clearInterval(cursorTimer);
  clearInterval(topTimer);
  if (watcher) watcher.stop();
});
