/* Açık pencerelerin konumlarını (z-sırasıyla) okuyan yardımcı süreç.
   Windows: PowerShell + Win32 API (EnumWindows / DWM)
   macOS:   osascript (JXA) + CGWindowListCopyWindowInfo
   Ek bir paket ya da derleme gerekmez. */
const { spawn } = require('child_process');
const { EventEmitter } = require('events');

const WIN_CS = String.raw`
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class SnowWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int size);
  [DllImport("dwmapi.dll", EntryPoint = "DwmGetWindowAttribute")] public static extern int DwmGetCloaked(IntPtr h, int a, out int v, int size);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  static bool dpiSet = false;
  public static string Snapshot(uint skipPid) {
    if (!dpiSet) { try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { } dpiSet = true; }
    StringBuilder sb = new StringBuilder("[");
    bool first = true;
    StringBuilder cls = new StringBuilder(256);
    EnumWindows(delegate (IntPtr h, IntPtr l) {
      if (!IsWindowVisible(h) || IsIconic(h)) return true;
      int ex = GetWindowLong(h, -20);
      if ((ex & 0x80) != 0 || (ex & 0x20) != 0 || (ex & 0x08000000) != 0) return true;
      uint pid; GetWindowThreadProcessId(h, out pid);
      if (pid == skipPid) return true;
      if (GetWindowTextLength(h) == 0) return true;
      int cloaked = 0; DwmGetCloaked(h, 14, out cloaked, 4);
      if (cloaked != 0) return true;
      cls.Clear(); GetClassName(h, cls, 256);
      string c = cls.ToString();
      if (c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd") return true;
      RECT r;
      if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r);
      int w = r.R - r.L, hh = r.B - r.T;
      if (w < 80 || hh < 40) return true;
      if (!first) sb.Append(',');
      first = false;
      sb.Append('[').Append(r.L).Append(',').Append(r.T).Append(',').Append(w).Append(',').Append(hh)
        .Append(',').Append(h.ToInt64()).Append(',').Append(IsZoomed(h) ? 1 : 0).Append(']');
      return true;
    }, IntPtr.Zero);
    sb.Append(']');
    return sb.ToString();
  }
}
`;

function winScript(skipPid, parentPid) {
  return `
$ErrorActionPreference = 'Stop'
trap { exit 1 }
Add-Type -TypeDefinition @'
${WIN_CS}
'@
$last = ''
$n = 0
while ($true) {
  $s = [SnowWin]::Snapshot(${skipPid})
  if ($s -ne $last) { [Console]::Out.WriteLine($s); [Console]::Out.Flush(); $last = $s }
  $n++
  if ($n % 20 -eq 0) {
    if (-not (Get-Process -Id ${parentPid} -ErrorAction SilentlyContinue)) { exit 0 }
    [Console]::Out.WriteLine(''); [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 200
}
`;
}

// JXA: ~2 dakikada bir kendini kapatır (bellek sızıntısına karşı), ana süreç yeniden başlatır.
const MAC_JXA = `
ObjC.import('CoreGraphics');
ObjC.import('Foundation');
function run(argv) {
  var skip = parseInt(argv[0], 10);
  var out = $.NSFileHandle.fileHandleWithStandardOutput;
  var last = '';
  for (var loop = 0; loop < 600; loop++) {
    var list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(17, 0))) || [];
    var res = [];
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (w.kCGWindowLayer !== 0) continue;
      if (w.kCGWindowOwnerPID === skip) continue;
      if (w.kCGWindowAlpha !== undefined && w.kCGWindowAlpha < 0.1) continue;
      var b = w.kCGWindowBounds;
      if (!b || b.Width < 80 || b.Height < 40) continue;
      res.push([Math.round(b.X), Math.round(b.Y), Math.round(b.Width), Math.round(b.Height), w.kCGWindowNumber, 0]);
    }
    var s = JSON.stringify(res);
    if (s !== last || loop % 25 === 0) {
      last = s;
      out.writeData($(s + '\\n').dataUsingEncoding($.NSUTF8StringEncoding));
    }
    delay(0.2);
  }
}
`;

class WindowWatcher extends EventEmitter {
  constructor() {
    super();
    this.proc = null;
    this.stopped = false;
    this.failures = 0;
  }

  start() {
    this.stopped = false;
    this.spawn();
  }

  spawn() {
    if (this.stopped) return;
    let proc;
    try {
      if (process.platform === 'win32') {
        const script = winScript(process.pid, process.pid);
        const encoded = Buffer.from(script, 'utf16le').toString('base64');
        proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } else if (process.platform === 'darwin') {
        proc = spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', MAC_JXA, String(process.pid)], {
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } else {
        return; // Linux: pencere birikimi yok, yalnızca zemin
      }
    } catch (e) {
      this.emit('error', e);
      return;
    }
    this.proc = proc;
    let buf = '';
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 1);
        if (!line || line[0] !== '[') continue;
        try {
          this.failures = 0;
          this.emit('windows', JSON.parse(line));
        } catch (_) { /* yarım satır */ }
      }
    });
    proc.stderr.on('data', (d) => this.emit('log', String(d)));
    proc.on('exit', () => {
      this.proc = null;
      if (this.stopped) return;
      this.failures++;
      // sürekli çöküyorsa yavaşla, ama vazgeçme
      const delay = this.failures > 5 ? 30000 : 500;
      setTimeout(() => this.spawn(), delay);
    });
  }

  stop() {
    this.stopped = true;
    if (this.proc) {
      try { this.proc.kill(); } catch (_) { /* yoksay */ }
      this.proc = null;
    }
  }
}

module.exports = { WindowWatcher };
