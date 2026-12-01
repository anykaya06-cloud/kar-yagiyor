/* Simgeleri saf Node ile üretir (ek paket yok): build/icon.png, assets/tray*.png */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const root = path.join(__dirname, '..');

/* ---- PNG kodlayıcı ---- */
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---- SDF tabanlı küçük ressam ---- */
const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
const sdBox = (x, y, cx, cy, hw, hh, r = 0) => {
  const dx = Math.abs(x - cx) - hw + r, dy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};
const sdSeg = (x, y, ax, ay, bx, by, w) => {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const t = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * t, pay - bay * t) - w;
};
const sdTri = (x, y, a, b, c) => {
  // işaretli üçgen mesafesi (yaklaşık, kenarlara göre)
  const e = [[a, b], [b, c], [c, a]];
  let d = Infinity, s = 1;
  for (const [p, q] of e) {
    const ex = q[0] - p[0], ey = q[1] - p[1];
    const wx = x - p[0], wy = y - p[1];
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
    d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
    if (ex * wy - ey * wx < 0) s = -1;
  }
  return s > 0 ? -d : d; // saat yönünün tersi köşe sırası varsayılır
};

function render(size, layers) {
  const buf = Buffer.alloc(size * size * 4);
  const SS = 4;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size, y = (py + (sy + 0.5) / SS) / size;
          let cr = 0, cg = 0, cb = 0, ca = 0;
          for (const L of layers) {
            if (L.sd(x, y) > 0) continue;
            const c = typeof L.color === 'function' ? L.color(x, y) : L.color;
            const la = c[3] === undefined ? 1 : c[3];
            cr = c[0] * la + cr * (1 - la);
            cg = c[1] * la + cg * (1 - la);
            cb = c[2] * la + cb * (1 - la);
            ca = la + ca * (1 - la);
          }
          r += cr; g += cg; b += cb; a += ca;
        }
      }
      const n = SS * SS, i = (py * size + px) * 4;
      const A = a / n;
      buf[i] = A > 0 ? Math.round(r / n / A) : 0;
      buf[i + 1] = A > 0 ? Math.round(g / n / A) : 0;
      buf[i + 2] = A > 0 ? Math.round(b / n / A) : 0;
      buf[i + 3] = Math.round(A * 255);
    }
  }
  return encodePNG(size, size, buf);
}

const mix = (c1, c2, t) => c1.map((v, i) => v + (c2[i] - v) * t);
const snow = (cx, cy, r) => (x, y) => {
  const t = Math.min(1, Math.max(0, (Math.hypot(x - (cx - r * 0.35), y - (cy - r * 0.4)) / (r * 1.4))));
  return mix([255, 255, 255], [190, 208, 235], t * t);
};

/* uygulama simgesi: gece mavisi zemin üzerinde kardan adam */
function appIcon(size) {
  const layers = [
    { sd: (x, y) => sdBox(x, y, 0.5, 0.5, 0.45, 0.45, 0.1), color: (x, y) => mix([30, 44, 120], [10, 14, 46], y) },
    { sd: (x, y) => sdCircle(x, y, 0.72, 0.24, 0.07), color: [255, 232, 160] },
    { sd: (x, y) => sdCircle(x, y, 0.75, 0.21, 0.065), color: (x, y) => mix([30, 44, 120], [10, 14, 46], y) },
    { sd: (x, y) => Math.max(0.82 + Math.sin(x * 9) * 0.015 - y, sdBox(x, y, 0.5, 0.5, 0.45, 0.45, 0.1)), color: [232, 238, 255] },
    { sd: (x, y) => sdCircle(x, y, 0.5, 0.66, 0.2), color: snow(0.5, 0.66, 0.2) },
    { sd: (x, y) => sdCircle(x, y, 0.5, 0.39, 0.14), color: snow(0.5, 0.39, 0.14) },
    // atkı
    { sd: (x, y) => sdBox(x, y, 0.5, 0.515, 0.13, 0.03, 0.03), color: [216, 38, 58] },
    { sd: (x, y) => sdBox(x, y, 0.43, 0.6, 0.03, 0.08, 0.02), color: [196, 30, 48] },
    // şapka
    { sd: (x, y) => sdBox(x, y, 0.5, 0.27, 0.16, 0.02, 0.015), color: [24, 26, 34] },
    { sd: (x, y) => sdBox(x, y, 0.5, 0.18, 0.095, 0.08, 0.01), color: [24, 26, 34] },
    { sd: (x, y) => sdBox(x, y, 0.5, 0.235, 0.096, 0.017), color: [200, 35, 47] },
    // yüz
    { sd: (x, y) => sdCircle(x, y, 0.455, 0.37, 0.016), color: [27, 29, 36] },
    { sd: (x, y) => sdCircle(x, y, 0.545, 0.37, 0.016), color: [27, 29, 36] },
    { sd: (x, y) => sdSeg(x, y, 0.5, 0.405, 0.6, 0.418, 0.016 * (1 - Math.max(0, Math.min(1, (x - 0.5) / 0.1))) + 0.004), color: [245, 120, 30] },
    // düğmeler
    { sd: (x, y) => sdCircle(x, y, 0.5, 0.6, 0.018), color: [27, 29, 36] },
    { sd: (x, y) => sdCircle(x, y, 0.5, 0.67, 0.018), color: [27, 29, 36] },
    { sd: (x, y) => sdCircle(x, y, 0.5, 0.74, 0.018), color: [27, 29, 36] },
    // kar taneleri
    ...[[0.2, 0.2], [0.3, 0.12], [0.16, 0.42], [0.85, 0.45], [0.8, 0.62], [0.25, 0.62], [0.62, 0.1]].map(([cx, cy]) => ({
      sd: (x, y) => sdCircle(x, y, cx, cy, 0.012), color: [255, 255, 255, 0.85],
    })),
  ];
  return render(size, layers);
}

/* kar tanesi (tepsi simgesi) */
function flakeLayers(color, bg) {
  const arms = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const P = (d, o) => [0.5 + ca * d - sa * o, 0.5 + sa * d + ca * o];
    const [ex, ey] = P(0.42, 0);
    arms.push((x, y) => sdSeg(x, y, 0.5, 0.5, ex, ey, 0.045));
    for (const [d, l] of [[0.24, 0.12], [0.33, 0.08]]) {
      const [bx, by] = P(d, 0);
      const [l1x, l1y] = P(d + l * 0.75, l * 0.75);
      const [l2x, l2y] = P(d + l * 0.75, -l * 0.75);
      arms.push((x, y) => sdSeg(x, y, bx, by, l1x, l1y, 0.035));
      arms.push((x, y) => sdSeg(x, y, bx, by, l2x, l2y, 0.035));
    }
  }
  const sdFlake = (x, y) => Math.min(...arms.map((f) => f(x, y)));
  const layers = [];
  if (bg) layers.push({ sd: (x, y) => sdCircle(x, y, 0.5, 0.5, 0.5), color: bg });
  layers.push({ sd: sdFlake, color });
  return layers;
}

function write(rel, buf) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, buf);
  console.log('yazıldı:', rel);
}

write('build/icon.png', appIcon(512));
write('assets/tray.png', render(16, flakeLayers([255, 255, 255], [47, 111, 208])));
write('assets/tray@2x.png', render(32, flakeLayers([255, 255, 255], [47, 111, 208])));
write('assets/trayTemplate.png', render(16, flakeLayers([0, 0, 0])));
write('assets/trayTemplate@2x.png', render(32, flakeLayers([0, 0, 0])));
