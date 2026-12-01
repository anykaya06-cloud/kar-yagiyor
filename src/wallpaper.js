/* Kış duvar kağıdını üretir, uygular ve eskisini geri yükler. */
const { BrowserWindow, app, screen } = require('electron');
const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message).toString().trim()));
      else resolve(String(stdout).trim());
    });
  });
}

function ps(script) {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  return run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded]);
}

const psQuote = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const asQuote = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';

async function getCurrent() {
  if (process.platform === 'win32') {
    const out = await ps(`
$p = Get-ItemProperty 'HKCU:\\Control Panel\\Desktop'
Write-Output ($p.WallPaper + '|' + $p.WallpaperStyle + '|' + $p.TileWallpaper)`);
    const [file, style, tile] = out.split('|');
    return { file: file || '', style: style || '10', tile: tile || '0' };
  }
  if (process.platform === 'darwin') {
    const file = await run('/usr/bin/osascript', ['-e', 'tell application "System Events" to get picture of desktop 1']);
    return { file };
  }
  return null;
}

async function setWallpaper(file, style, tile) {
  if (process.platform === 'win32') {
    await ps(`
Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
public static class SnowWP {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int SystemParametersInfo(int a, int b, string c, int d);
}
'@
Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value ${psQuote(style || '10')}
Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value ${psQuote(tile || '0')}
[void][SnowWP]::SystemParametersInfo(20, 0, ${psQuote(file)}, 3)`);
    return;
  }
  if (process.platform === 'darwin') {
    await run('/usr/bin/osascript', ['-e', `tell application "System Events" to tell every desktop to set picture to ${asQuote(file)}`]);
    return;
  }
  throw new Error('Bu işletim sistemi desteklenmiyor');
}

/* Gizli bir pencerede sahneyi ekran çözünürlüğünde çizer, PNG/JPEG dosyası döndürür. */
async function renderScene() {
  const d = screen.getPrimaryDisplay();
  const W = Math.round(d.size.width * d.scaleFactor);
  const H = Math.round(d.size.height * d.scaleFactor);
  const win = new BrowserWindow({
    show: false,
    width: 400,
    height: 300,
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  try {
    await win.loadFile(path.join(__dirname, 'renderer', 'scene.html'));
    const dataUrl = await win.webContents.executeJavaScript(`window.renderWallpaper(${W}, ${H})`, true);
    const base64 = String(dataUrl).split(',')[1];
    const dir = path.join(app.getPath('userData'), 'wallpapers');
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) {
      if (f.startsWith('kis-') && f.endsWith('.jpg')) try { fs.unlinkSync(path.join(dir, f)); } catch (_) { /* kullanımda olabilir */ }
    }
    // macOS aynı yolu önbelleğe aldığı için her seferinde yeni dosya adı
    const file = path.join(dir, `kis-${Date.now()}.jpg`);
    fs.writeFileSync(file, Buffer.from(base64, 'base64'));
    return file;
  } finally {
    win.destroy();
  }
}

function isOurs(file) {
  return !!file && file.includes(path.join(app.getPath('userData'), 'wallpapers'));
}

async function applyWinter(settings, save) {
  let current = null;
  try { current = await getCurrent(); } catch (_) { /* yoksay */ }
  if (current && current.file && !isOurs(current.file)) {
    settings.originalWallpaper = current;
    save();
  }
  const file = await renderScene();
  await setWallpaper(file, '10', '0');
  settings.wallpaperApplied = true;
  save();
  return file;
}

async function restore(settings, save) {
  const o = settings.originalWallpaper;
  if (!o || !o.file) throw new Error('Kayıtlı eski duvar kağıdı bulunamadı');
  await setWallpaper(o.file, o.style, o.tile);
  settings.wallpaperApplied = false;
  save();
}

module.exports = { applyWinter, restore, renderScene };
