/* Kar Yağıyor — canlı kar motoru.
   Kar taneleri, pencere üstlerinde ve görev çubuğunda biriken kar, kar küreme aracı,
   kendi kendine yuvarlanıp kardan adama dönüşen kar topları. */
(function () {
  'use strict';
  const COL = 3;
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const Art = window.SnowArt;

  const INTENSITY = { light: 0.45, normal: 1, heavy: 1.8, blizzard: 3.2 };
  const WIND = { none: 0, light: 16, strong: 48 };
  const CAP_MAX = 15;
  const GROUND_MAX = 34;
  const DEPOSIT = 36; // bir kar tanesinin bıraktığı kar (r² ile çarpılır)

  const HATS = [
    { type: 'top', band: '#c7232f' },
    { type: 'top', band: '#2f7d4f' },
    { type: 'beanie', c1: '#d8323e', c2: '#f4f6fa' },
    { type: 'beanie', c1: '#2f6fd0', c2: '#f4f6fa' },
    { type: 'beanie', c1: '#2f8a52', c2: '#e8473f' },
    { type: 'santa' },
  ];
  const SCARVES = [
    { c1: '#d8263a', c2: '#ffffff' },
    { c1: '#2f8a52', c2: '#f2c84b' },
    { c1: '#2d5fbf', c2: '#e9eef8' },
    { c1: '#8a3fc2', c2: '#ffd0f0' },
    { c1: '#e8732a', c2: '#fff1d6' },
  ];

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  function softDot(size, hard) {
    const c = makeCanvas(size, size), g = c.getContext('2d'), r = size / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(hard, 'rgba(255,255,255,0.92)');
    gr.addColorStop(Math.min(1, hard + 0.28), 'rgba(232,242,255,0.32)');
    gr.addColorStop(1, 'rgba(232,242,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function crystalSprite(size) {
    const c = makeCanvas(size, size), g = c.getContext('2d'), m = size / 2, R = size * 0.4;
    g.translate(m, m);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineCap = 'round';
    g.shadowColor = 'rgba(190,220,255,0.95)';
    g.shadowBlur = size * 0.08;
    g.lineWidth = size * 0.045;
    for (let k = 0; k < 6; k++) {
      g.save();
      g.rotate((k * TAU) / 6);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -R);
      for (const [t, L] of [[0.42, 0.3], [0.68, 0.2]]) {
        const l = R * L;
        g.moveTo(0, -R * t);
        g.lineTo(l * 0.8, -R * t - l * 0.75);
        g.moveTo(0, -R * t);
        g.lineTo(-l * 0.8, -R * t - l * 0.75);
      }
      g.stroke();
      g.restore();
    }
    g.beginPath();
    g.arc(0, 0, size * 0.06, 0, TAU);
    g.fillStyle = '#fff';
    g.fill();
    return c;
  }

  function subtract(segs, a, b) {
    const out = [];
    for (const [s, e] of segs) {
      if (b <= s || a >= e) { out.push([s, e]); continue; }
      if (a > s) out.push([s, a]);
      if (b < e) out.push([b, e]);
    }
    return out;
  }

  /* Üzerinde kar biriken yüzey: pencere üst kenarı veya zemin (görev çubuğu / Dock). */
  class Surface {
    constructor(kind, id, x, y, w, maxH, taper) {
      this.kind = kind;
      this.id = id;
      this.maxH = maxH;
      this.taper = taper;
      this.segs = [];
      this.spillL = 0;
      this.spillR = 0;
      this.avg = 0;
      this.peak = 0;
      this.dirty = true;
      this.cache = null;
      this.place(x, y, w, true);
    }
    place(x, y, w, reset) {
      const n = Math.max(3, Math.ceil(w / COL));
      if (reset || !this.h) this.h = new Float32Array(n);
      else if (n !== this.n) {
        const nh = new Float32Array(n);
        nh.set(this.h.subarray(0, Math.min(n, this.n)));
        this.h = nh;
      }
      this.x = x; this.y = y; this.w = w; this.n = n;
      this.segs = [[x, x + w]];
      this.dirty = true;
    }
    col(x) { return Math.floor((x - this.x) / COL); }
    limit(i) {
      if (!this.taper) return this.maxH;
      const d = Math.min(i, this.n - 1 - i) * COL + 2;
      return this.maxH * Math.min(1, Math.sqrt(d / (this.kind === 'ground' ? 34 : 18)));
    }
    heightAt(x) {
      const f = (x - this.x) / COL - 0.5;
      const i = Math.floor(f), t = f - i;
      const a = this.h[clamp(i, 0, this.n - 1)], b = this.h[clamp(i + 1, 0, this.n - 1)];
      return a + (b - a) * t;
    }
    topAt(x) { return this.y - this.heightAt(x); }
    visibleAt(x) {
      for (const s of this.segs) if (x >= s[0] && x <= s[1]) return true;
      return false;
    }
    deposit(x, area) {
      const c = this.col(x);
      const W = [0.1, 0.2, 0.4, 0.2, 0.1];
      for (let k = -2; k <= 2; k++) {
        const i = c + k;
        if (i < 0 || i >= this.n) continue;
        this.h[i] = Math.min(this.h[i] + (area * W[k + 2]) / COL, this.limit(i) + 1.5);
      }
      this.dirty = true;
    }
    settle() {
      const h = this.h, n = this.n, S = 2.2;
      // hafif yayılma: sivri tepeleri yumuşatır
      let prev = h[0];
      for (let i = 1; i < n - 1; i++) {
        const cur = h[i];
        h[i] = cur * 0.8 + (prev + h[i + 1]) * 0.1;
        prev = cur;
      }
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n - 1; i++) {
          const d = h[i] - h[i + 1];
          if (d > S) { const m = (d - S) * 0.5; h[i] -= m; h[i + 1] += m; }
          else if (d < -S) { const m = (-d - S) * 0.5; h[i] += m; h[i + 1] -= m; }
        }
      }
      let sum = 0, peak = 0;
      for (let i = 0; i < n; i++) {
        const lim = this.limit(i);
        if (h[i] > lim) {
          const ex = h[i] - lim;
          h[i] = lim;
          if (this.taper) {
            if (i < n / 2) this.spillL += ex * COL; else this.spillR += ex * COL;
          }
        }
        sum += h[i];
        if (h[i] > peak) peak = h[i];
      }
      this.avg = sum / n;
      this.peak = peak;
      this.dirty = true;
    }
    render(dpr) {
      const pad = 10;
      const cw = this.w + pad * 2, ch = this.maxH + pad * 2 + 4;
      const pw = Math.ceil(cw * dpr), ph = Math.ceil(ch * dpr);
      if (!this.cache || this.cache.width !== pw || this.cache.height !== ph) this.cache = makeCanvas(pw, ph);
      const g = this.cache.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, pw, ph);
      this.dirty = false;
      if (this.peak < 0.25) return;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = this.maxH + pad, h = this.h, n = this.n;
      const px = (i) => pad + (i + 0.5) * COL;
      const traceTop = () => {
        g.lineTo(pad, base - h[0] * 0.6);
        g.lineTo(px(0), base - h[0]);
        for (let i = 1; i < n; i++) {
          const mx = (px(i - 1) + px(i)) / 2, my = base - (h[i - 1] + h[i]) / 2;
          g.quadraticCurveTo(px(i - 1), base - h[i - 1], mx, my);
        }
        g.lineTo(px(n - 1), base - h[n - 1]);
        g.lineTo(pad + this.w, base - h[n - 1] * 0.6);
      };
      g.beginPath();
      g.moveTo(pad, base);
      traceTop();
      g.lineTo(pad + this.w, base);
      g.closePath();
      const gr = g.createLinearGradient(0, base - this.maxH, 0, base);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.65, '#f3f7ff');
      gr.addColorStop(1, '#d6e3f5');
      g.fillStyle = gr;
      g.shadowColor = 'rgba(25,45,90,0.42)';
      g.shadowBlur = 7;
      g.shadowOffsetY = 2;
      g.fill();
      g.shadowColor = 'transparent';
      // üst parlama
      g.beginPath();
      g.moveTo(pad, base);
      traceTop();
      g.strokeStyle = 'rgba(255,255,255,0.95)';
      g.lineWidth = 1.1;
      g.stroke();
      // alt mavi gölge çizgisi
      g.beginPath();
      g.moveTo(pad + 2, base - 0.5);
      g.lineTo(pad + this.w - 2, base - 0.5);
      g.strokeStyle = 'rgba(150,175,215,0.55)';
      g.lineWidth = 1;
      g.stroke();
    }
    draw(ctx, dpr) {
      if (!this.cache || this.peak < 0.25 || !this.segs.length) return;
      const pad = 10;
      ctx.save();
      ctx.beginPath();
      const top = this.y - this.maxH - pad, hh = this.maxH + pad * 2 + 4;
      for (const [a, b] of this.segs) {
        const l = a <= this.x + 0.5 ? a - pad : a;
        const r = b >= this.x + this.w - 0.5 ? b + pad : b;
        ctx.rect(l, top, r - l, hh);
      }
      ctx.clip();
      ctx.drawImage(this.cache, this.x - pad, top, this.w + pad * 2, (this.cache.height / dpr));
      ctx.restore();
    }
  }

  class SnowEngine {
    constructor(canvas, settings) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.settings = Object.assign(
        { snowing: true, intensity: 'normal', wind: 'light', windowSnow: true, plow: true, snowman: true, mouse: true },
        settings || {}
      );
      this.flakes = [];
      this.caps = new Map();
      this.capOrder = [];
      this.windows = [];
      this.ground = null;
      this.chunks = [];
      this.powder = [];
      this.glints = [];
      this.smoke = [];
      this.balls = [];
      this.snowmen = [];
      this.build = null;
      this.wind = 0;
      this.windDir = Math.random() < 0.5 ? -1 : 1;
      this.windFlipT = rand(90, 200);
      this.cursor = null;
      this.cursorPrev = null;
      this.cursorV = { x: 0, y: 0 };
      this.t = 0;
      this.last = 0;
      this.lastFrame = 0;
      this.settleT = 0;
      this.renderT = 0;
      this.capRollT = rand(6, 12);
      this.glintT = 0;
      this.plow = { state: 'off', x: -300, dir: 1, nextDir: 1, cool: rand(20, 35), load: 0, wheel: 0, smokeT: 0 };
      this.smCool = rand(8, 14);
      this.hidden = false;
      this.face = null;
      this.sprites = { soft: softDot(64, 0.22), dot: softDot(32, 0.5), crystal: crystalSprite(64) };
      this.resize(window.innerWidth, window.innerHeight);
    }

    /* ---------- dış API ---------- */
    resize(w, h) {
      this.dpr = window.devicePixelRatio || 1;
      this.W = w; this.H = h;
      this.cv.width = Math.round(w * this.dpr);
      this.cv.height = Math.round(h * this.dpr);
      this.cv.style.width = w + 'px';
      this.cv.style.height = h + 'px';
      this.s = clamp(h / 1080, 0.75, 1.8);
      if (!this.flakes.length) for (let i = 0; i < this.targetFlakes(); i++) this.flakes.push(this.newFlake(true));
      for (const c of this.caps.values()) c.dirty = true;
      if (this.ground) this.ground.dirty = true;
    }
    targetFlakes() {
      if (!this.settings.snowing) return 0;
      const k = INTENSITY[this.settings.intensity] || 1;
      return Math.min(1800, Math.round(((this.W * this.H) / 8500) * k));
    }
    updateSettings(s) {
      const prev = this.settings;
      this.settings = Object.assign({}, prev, s);
      if (prev.windowSnow && !this.settings.windowSnow) {
        for (const c of this.caps.values()) this.shake(c);
        this.caps.clear();
        this.capOrder = [];
      }
      if (!prev.windowSnow && this.settings.windowSnow) this.setWindows(this.windows);
      if (prev.snowman && !this.settings.snowman) this.meltAll(true);
    }
    setGround(g) {
      if (!g) { this.ground = null; return; }
      const x0 = Math.max(0, g.x0 === undefined ? 0 : g.x0);
      const x1 = Math.min(this.W, g.x1 === undefined ? this.W : g.x1);
      const cur = this.ground;
      if (cur && Math.abs(cur.y - g.y) < 1 && Math.abs(cur.x - x0) < 1 && Math.abs(cur.w - (x1 - x0)) < 1) return;
      const full = x0 <= 1 && x1 >= this.W - 1;
      const gs = new Surface('ground', 'ground', x0, g.y, x1 - x0, GROUND_MAX * this.s, !full);
      gs.full = full;
      for (let i = 0; i < gs.n; i++) gs.h[i] = 1.2 + Math.sin(i * 0.05) * 0.6 + Math.random() * 0.8;
      gs.settle();
      this.ground = gs;
      this.snowmen = [];
      this.build = null;
      this.balls = [];
      const p = this.plow;
      p.load = 0;
      if (full) { p.state = 'off'; p.x = -300; }
      else { p.state = 'park'; p.dir = 1; p.x = gs.x + 52 * this.s; }
    }
    /* list: z-sırasına göre (en üstteki ilk) [{id,x,y,w,h,noCap}] — yerel koordinatlar */
    setWindows(list) {
      this.windows = list || [];
      if (!this.settings.windowSnow) return;
      const seen = new Set();
      for (const w of this.windows) {
        if (w.noCap || w.y < 24 || w.w < 60) continue;
        const id = String(w.id);
        seen.add(id);
        let cap = this.caps.get(id);
        if (!cap) {
          cap = new Surface('cap', id, w.x, w.y, w.w, CAP_MAX * this.s, true);
          this.caps.set(id, cap);
        } else if (Math.abs(cap.x - w.x) > 1.5 || Math.abs(cap.y - w.y) > 1.5) {
          this.shake(cap);
          cap.place(w.x, w.y, w.w, true);
        } else if (Math.abs(cap.w - w.w) > 1) {
          cap.place(cap.x, cap.y, w.w, false);
        }
      }
      for (const [id, cap] of this.caps) {
        if (!seen.has(id)) { this.shake(cap); cap.removed = true; this.caps.delete(id); }
      }
      // görünür bölümler (üstteki pencerelerin örttüğü yerler hariç)
      const order = [];
      for (let i = 0; i < this.windows.length; i++) {
        const w = this.windows[i];
        const cap = this.caps.get(String(w.id));
        if (!cap) continue;
        let segs = [[w.x, w.x + w.w]];
        for (let j = 0; j < i && segs.length; j++) {
          const o = this.windows[j];
          if (o.y <= w.y + 2 && o.y + o.h >= w.y - cap.maxH * 0.5) segs = subtract(segs, o.x, o.x + o.w);
        }
        cap.segs = segs
          .map(([a, b]) => [Math.max(a, 0), Math.min(b, this.W)])
          .filter(([a, b]) => b - a > 4);
        order.push(cap);
      }
      this.capOrder = order;
    }
    setCursor(p) { this.cursor = p; }
    /* img: yuvarlak kırpılmış yüz fotoğrafı (Image/Canvas) ya da null */
    setFace(img) {
      const changed = !!img !== !!this.face || (img && img !== this.face);
      this.face = img || null;
      if (!changed || !img || !this.settings.snowman) return;
      // yeni yüzü hemen göstermek için: bir kardan adamı erit, yenisi yuvarlanarak gelsin
      const alive = this.snowmen.filter((m) => !m.melting);
      if (!this.build && alive.length >= this.maxSnowmen() && alive.length) {
        alive[0].melting = true;
        alive[0].forceMelt = true;
      }
      this.smCool = Math.min(this.smCool, 2.5);
    }
    setHidden(h) {
      this.hidden = !!h;
      this.cv.style.opacity = h ? '0' : '1';
    }
    clearSnow() {
      for (const c of this.caps.values()) { this.shake(c); c.h.fill(0); c.settle(); }
      if (this.ground) {
        const g = this.ground;
        for (let i = 0; i < g.n; i += 6) {
          if (g.h[i] > 3 && Math.random() < 0.5) this.puff(g.x + i * COL, g.topAt(g.x + i * COL), 2 * this.s, 3);
        }
        g.h.fill(0.4);
        g.settle();
      }
      this.balls = [];
      this.meltAll(true);
    }
    meltAll(fast) {
      for (const sm of this.snowmen) { sm.forceMelt = fast; sm.melting = true; }
      this.build = null;
    }
    start() {
      const frame = (now) => {
        requestAnimationFrame(frame);
        if (now - this.lastFrame < (this.settings.saver ? 31 : 15)) return; // 60 / 30 fps sınırı
        let dt = this.last ? (now - this.last) / 1000 : 0.016;
        this.last = now;
        this.lastFrame = now;
        dt = Math.min(dt, 0.05);
        if (this.hidden) return;
        this.update(dt);
        this.draw();
      };
      requestAnimationFrame(frame);
    }

    /* ---------- kar taneleri ---------- */
    newFlake(anywhere) {
      const s = this.s, L = Math.random();
      const layer = L < 0.45 ? 0 : L < 0.86 ? 1 : 2;
      const f = { layer, px: 0, py: 0, rot: rand(0, TAU), vr: rand(-1, 1) };
      if (layer === 0) { f.r = rand(0.7, 1.4) * s; f.vy = rand(20, 36) * s; f.a = rand(0.35, 0.6); }
      else if (layer === 1) { f.r = rand(1.4, 2.6) * s; f.vy = rand(40, 68) * s; f.a = rand(0.72, 0.95); }
      else { f.r = rand(2.8, 4.8) * s; f.vy = rand(72, 112) * s; f.a = rand(0.5, 0.82); f.crystal = Math.random() < 0.35; }
      f.amp = rand(6, 22) * (0.6 + layer * 0.4) * s;
      f.freq = rand(0.4, 1.3);
      f.ph = rand(0, TAU);
      f.x = rand(-40, this.W + 40);
      f.y = anywhere ? rand(-20, this.H) : rand(-90, -8);
      return f;
    }

    hitTest(x, y0, y1, skip) {
      for (const s of this.capOrder) {
        if (s === skip) continue;
        if (y1 < s.y - s.maxH - 2 || y0 > s.y) continue;
        if (x < s.x || x > s.x + s.w || !s.visibleAt(x)) continue;
        const top = s.topAt(x);
        if (y0 <= top + 0.5 && y1 >= top) return s;
      }
      const g = this.ground;
      if (g && x >= g.x && x <= g.x + g.w) {
        const top = g.topAt(x);
        if (y0 <= top + 0.5 && y1 >= top) return g;
      }
      return null;
    }

    puff(x, y, r, n) {
      const s = this.s;
      for (let i = 0; i < n; i++) {
        this.powder.push({ x, y, vx: rand(-55, 55) * s, vy: rand(-80, -15) * s, life: 0, max: rand(0.35, 0.75), r: rand(0.8, 1.9) * s * Math.max(0.6, r / 3) });
      }
      if (this.powder.length > 500) this.powder.splice(0, this.powder.length - 500);
    }

    shake(cap) {
      const h = cap.h;
      for (const [a, b] of cap.segs) {
        const i0 = Math.max(0, cap.col(a)), i1 = Math.min(cap.n - 1, cap.col(b));
        for (let i = i0; i <= i1; i += 4) {
          let area = 0;
          for (let k = 0; k < 4 && i + k < cap.n; k++) area += h[i + k] * COL;
          if (area < 5) continue;
          const r = clamp(Math.sqrt(area / Math.PI) * 0.75, 1.2, 5.5 * this.s);
          this.chunks.push({ x: cap.x + (i + 2) * COL, y: cap.y - h[i] * 0.5, vx: rand(-25, 25), vy: rand(-45, 0), r, area: area * 0.7, rot: rand(0, TAU) });
        }
      }
      if (this.chunks.length > 700) this.chunks.splice(0, this.chunks.length - 700);
    }

    /* ---------- güncelleme ---------- */
    update(dt) {
      this.t += dt;
      const s = this.s, set = this.settings;

      // rüzgar
      this.windFlipT -= dt;
      if (this.windFlipT < 0) { this.windDir *= -1; this.windFlipT = rand(120, 260); }
      let base = WIND[set.wind] || 0;
      if (set.intensity === 'blizzard') base += 30;
      const gust = 0.7 + 0.45 * Math.sin(this.t * 0.13) + 0.25 * Math.sin(this.t * 0.71 + 1.3);
      this.wind = lerp(this.wind, base * this.windDir * gust * s, Math.min(1, dt * 0.8));

      // fare
      if (this.cursor && this.cursorPrev) {
        this.cursorV.x = lerp(this.cursorV.x, (this.cursor.x - this.cursorPrev.x) / dt, 0.3);
        this.cursorV.y = lerp(this.cursorV.y, (this.cursor.y - this.cursorPrev.y) / dt, 0.3);
      } else { this.cursorV.x = 0; this.cursorV.y = 0; }
      this.cursorPrev = this.cursor ? { x: this.cursor.x, y: this.cursor.y } : null;
      const cur = set.mouse ? this.cursor : null;
      const CR = 95 * s;

      // kar taneleri
      const target = this.targetFlakes();
      const fl = this.flakes;
      for (let i = fl.length - 1; i >= 0; i--) {
        const f = fl[i];
        const py0 = f.y;
        f.y += (f.vy + f.py) * dt;
        f.x += (this.wind * (0.5 + f.layer * 0.35) + Math.cos(this.t * f.freq + f.ph) * f.amp + f.px) * dt;
        f.rot += f.vr * dt;
        if (cur) {
          const dx = f.x - cur.x, dy = f.y - cur.y;
          if (dx > -CR && dx < CR && dy > -CR && dy < CR) {
            const d = Math.hypot(dx, dy);
            if (d < CR && d > 0.5) {
              const k = (1 - d / CR);
              const push = k * k * 1400 * dt;
              f.px += (dx / d) * push + this.cursorV.x * k * 0.04;
              f.py += (dy / d) * push * 0.6 + this.cursorV.y * k * 0.04;
            }
          }
        }
        const decay = Math.exp(-2.5 * dt);
        f.px *= decay; f.py *= decay;
        if (f.x < -60) f.x += this.W + 120; else if (f.x > this.W + 60) f.x -= this.W + 120;

        let gone = f.y > this.H + 10;
        if (!gone && f.layer < 2) {
          const hit = this.hitTest(f.x, py0, f.y);
          if (hit) {
            const k = f.layer === 1 ? 1 : 1.8;
            hit.deposit(f.x, f.r * f.r * DEPOSIT * k * (INTENSITY[set.intensity] > 2 ? 1.3 : 1));
            gone = true;
          }
        }
        if (gone) {
          if (fl.length > target) { fl[i] = fl[fl.length - 1]; fl.pop(); }
          else fl[i] = this.newFlake(false);
        }
      }
      // eksik taneleri yavaşça ekle
      for (let k = 0; k < 6 && fl.length < target; k++) fl.push(this.newFlake(false));

      // kopan kar parçaları
      for (let i = this.chunks.length - 1; i >= 0; i--) {
        const c = this.chunks[i];
        c.vy += 1100 * dt;
        c.vx *= 1 - 0.8 * dt;
        c.x += c.vx * dt;
        const py = c.y;
        c.y += c.vy * dt;
        c.rot += c.vx * dt * 0.05;
        const hit = this.hitTest(c.x, py + c.r * 0.5, c.y + c.r * 0.5);
        if (hit) {
          hit.deposit(c.x, c.area);
          this.puff(c.x, hit.topAt(c.x), c.r, c.r > 3 ? 3 : 1);
          this.chunks.splice(i, 1);
        } else if (c.y > this.H + 30) this.chunks.splice(i, 1);
      }

      // toz
      for (let i = this.powder.length - 1; i >= 0; i--) {
        const p = this.powder[i];
        p.life += dt;
        if (p.life > p.max) { this.powder.splice(i, 1); continue; }
        p.vy += 380 * dt;
        p.vx *= 1 - 2 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // çökelme / akma (10 Hz)
      this.settleT -= dt;
      if (this.settleT <= 0) {
        this.settleT = 0.1;
        const all = this.ground ? [...this.caps.values(), this.ground] : [...this.caps.values()];
        for (const sf of all) {
          sf.settle();
          if (sf.spillL > 16) { this.spill(sf, -1, sf.spillL); sf.spillL = 0; }
          if (sf.spillR > 16) { this.spill(sf, 1, sf.spillR); sf.spillR = 0; }
        }
      }

      this.updateGlints(dt);
      this.updateCapBalls(dt);
      this.updatePlow(dt);
      this.updateSnowmen(dt);

      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const p = this.smoke[i];
        p.life += dt;
        if (p.life > p.max) { this.smoke.splice(i, 1); continue; }
        p.x += (p.vx + this.wind * 0.4) * dt;
        p.y += p.vy * dt;
        p.r += dt * 7 * s;
      }
    }

    spill(sf, side, area) {
      const x = side < 0 ? sf.x + 1 : sf.x + sf.w - 1;
      if (!sf.visibleAt(x) && sf.kind === 'cap') return;
      const r = clamp(Math.sqrt(area / Math.PI) * 0.8, 1.2, 4.5 * this.s);
      this.chunks.push({ x, y: sf.y - 2, vx: side * rand(10, 40), vy: rand(-10, 10), r, area: area * 0.8, rot: 0 });
    }

    updateGlints(dt) {
      const s = this.s;
      this.glintT -= dt;
      if (this.glintT <= 0 && this.glints.length < 45) {
        this.glintT = 0.07;
        let sf = this.ground;
        if (this.capOrder.length && Math.random() < 0.35) sf = pick(this.capOrder);
        if (sf && sf.segs.length) {
          const [a, b] = pick(sf.segs);
          const x = rand(a, b);
          if (sf.heightAt(x) > 3) {
            this.glints.push({ x, y: sf.topAt(x) + rand(0.5, 3), life: 0, max: rand(0.5, 1.2), r: rand(1.1, 2.3) * s });
          }
        }
      }
      for (let i = this.glints.length - 1; i >= 0; i--) {
        const g = this.glints[i];
        g.life += dt;
        if (g.life > g.max) this.glints.splice(i, 1);
      }
    }

    /* Pencere üstünde biriken kardan arada bir kar topu oluşup kenardan yuvarlanır. */
    updateCapBalls(dt) {
      const s = this.s;
      this.capRollT -= dt;
      if (this.capRollT <= 0) {
        this.capRollT = rand(5, 11);
        if (this.balls.length < 3) {
          const cands = this.capOrder.filter((c) => c.avg > c.maxH * 0.45 && c.segs.some(([a, b]) => b - a > 160));
          if (cands.length) {
            const cap = pick(cands);
            const seg = cap.segs.reduce((m, sg) => (sg[1] - sg[0] > m[1] - m[0] ? sg : m));
            const x = rand(seg[0] + 50, seg[1] - 50);
            const dir = x - seg[0] < seg[1] - x ? -1 : 1;
            this.balls.push({ mode: 'roll', cap, x, y: cap.topAt(x), r: 2 * s, dir, rot: 0, vx: 0, vy: 0 });
          }
        }
      }
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i];
        if (b.mode === 'roll') {
          const cap = b.cap;
          const sp = 62 * s;
          b.x += b.dir * sp * dt;
          b.r = Math.min(10 * s, b.r + 4.2 * s * dt);
          b.rot += (b.dir * sp * dt) / b.r;
          const c0 = cap.col(b.x - b.r * 0.5), c1 = cap.col(b.x + b.r * 0.5);
          for (let c = c0; c <= c1; c++) if (c >= 0 && c < cap.n) cap.h[c] = Math.max(0.3, cap.h[c] - cap.h[c] * 3 * dt);
          cap.dirty = true;
          b.y = cap.topAt(b.x) - b.r * 0.85;
          if (cap.removed || !cap.visibleAt(b.x)) { b.mode = 'fall'; b.vx = b.dir * sp; b.vy = -20 * s; }
        } else {
          b.vy += 1100 * dt;
          b.x += b.vx * dt;
          const py = b.y;
          b.y += b.vy * dt;
          b.rot += (b.vx * dt) / b.r;
          const hit = this.hitTest(b.x, py + b.r, b.y + b.r, b.cap);
          if (hit) {
            hit.deposit(b.x, Math.PI * b.r * b.r * 0.6);
            this.puff(b.x, hit.topAt(b.x), b.r, 12);
            this.balls.splice(i, 1);
          } else if (b.y > this.H + 40) this.balls.splice(i, 1);
        }
      }
    }

    /* ---------- kar küreme aracı ---------- */
    updatePlow(dt) {
      const g = this.ground, p = this.plow, s = this.s;
      if (!g || !this.settings.plow || g.w < 260 * s) {
        if (p.state === 'drive' && g && g.full) p.state = 'off';
        return;
      }
      if (p.state === 'off' || p.state === 'park') {
        if (p.state === 'off') p.x = -300;
        p.cool -= dt;
        if (p.cool <= 0 && g.avg > g.maxH * 0.32) {
          if (g.full) { p.dir = p.nextDir; p.x = p.dir > 0 ? -90 * s : this.W + 90 * s; }
          else p.dir = p.x < g.x + g.w / 2 ? 1 : -1;
          p.state = 'drive';
          p.load = 0;
        }
        return;
      }
      // sürüş
      const sp = 72 * s;
      const prevBlade = p.x + p.dir * 47 * s;
      p.x += p.dir * sp * dt;
      const blade = p.x + p.dir * 47 * s;
      p.wheel += (sp * dt) / (5 * s);
      const a = Math.min(prevBlade, blade) - 2, b = Math.max(prevBlade, blade) + 2;
      for (let c = g.col(a); c <= g.col(b); c++) {
        if (c < 0 || c >= g.n) continue;
        const ex = g.h[c] - 0.6;
        if (ex > 0) { p.load += ex * COL; g.h[c] = 0.6; }
      }
      g.dirty = true;
      // egzoz dumanı
      p.smokeT -= dt;
      if (p.smokeT <= 0) {
        p.smokeT = rand(0.18, 0.32);
        this.smoke.push({ x: p.x + p.dir * 11.5 * s, y: g.y - 52 * s, vx: -p.dir * rand(8, 20) * s, vy: -rand(18, 30) * s, r: rand(2, 3.5) * s, life: 0, max: rand(1, 1.6) });
      }
      // önündeki yığından kar dökülmesi
      if (p.load > 60 && Math.random() < dt * 3) {
        const ph = this.pileH();
        this.powder.push({ x: blade + p.dir * rand(4, 14) * s, y: g.y - ph * 0.8, vx: p.dir * rand(10, 40), vy: -rand(10, 40), life: 0, max: 0.6, r: rand(1, 2) * s });
      }
      if (g.full) {
        if ((p.dir > 0 && p.x > this.W + 140 * s) || (p.dir < 0 && p.x < -140 * s)) {
          p.state = 'off';
          p.cool = rand(45, 90);
          p.nextDir = -p.dir;
          p.load = 0;
        }
      } else {
        const end = p.dir > 0 ? g.x + g.w - 52 * s : g.x + 52 * s;
        if ((p.dir > 0 && p.x >= end) || (p.dir < 0 && p.x <= end)) {
          p.x = end;
          // yığını kenardan aşağı it
          let load = p.load;
          const edge = p.dir > 0 ? g.x + g.w + 2 : g.x - 2;
          while (load > 0) {
            const area = Math.min(load, rand(40, 90));
            load -= area;
            this.chunks.push({ x: edge + p.dir * rand(0, 10), y: g.y - rand(2, 20) * s, vx: p.dir * rand(20, 70), vy: rand(-60, 0), r: clamp(Math.sqrt(area / Math.PI), 1.5, 5 * s), area: 0, rot: 0 });
          }
          p.load = 0;
          p.state = 'park';
          p.cool = rand(45, 90);
        }
      }
    }
    pileH() {
      return Math.min(30 * this.s, 3 + Math.sqrt(this.plow.load) * 0.5 * this.s);
    }

    /* ---------- kardan adam ---------- */
    groundGeo(sm) {
      const gy = this.ground.y;
      const bY = gy - sm.baseR * 0.86;
      const mY = bY - (sm.baseR + sm.midR) * 0.8;
      const hY = mY - (sm.midR + sm.headR) * 0.82;
      return { gy, bY, mY, hY };
    }
    maxSnowmen() {
      if (!this.ground) return 0;
      return clamp(Math.floor(this.ground.w / (650 * this.s)), 1, 3);
    }
    startBuild() {
      const g = this.ground, s = this.s;
      const baseR = rand(24, 31) * s;
      let x = null;
      for (let k = 0; k < 25; k++) {
        const c = rand(g.x + 110 * s, g.x + g.w - 110 * s);
        if (this.snowmen.every((o) => Math.abs(o.x - c) > 170 * s)) { x = c; break; }
      }
      if (x === null) { this.smCool = 20; return; }
      const firstDir = Math.random() < 0.5 ? 1 : -1;
      // fotoğraflı kafa daha büyük olsun ki yüz tanınsın
      const headR = baseR * (this.face ? 0.68 : 0.54);
      this.build = { x, baseR, midR: baseR * 0.74, headR, stage: 0, firstDir, roller: null, wait: 0, sm: null };
      this.newRoller(this.build, baseR, firstDir, x);
    }
    newRoller(b, rTarget, dir, stopX) {
      const g = this.ground, s = this.s;
      let startX;
      if (g.full) startX = dir > 0 ? -16 * s : this.W + 16 * s;
      else startX = dir > 0 ? g.x + 8 * s : g.x + g.w - 8 * s;
      b.roller = { x: startX, startX, stopX, r0: 3.5 * s, r1: rTarget, r: 3.5 * s, rot: 0, dir, state: 'roll', y: g.y, hop: 0 };
    }
    stepBuild(dt) {
      const b = this.build, g = this.ground, s = this.s, R = b.roller;
      if (R) {
        if (R.state === 'roll') {
          const step = Math.min(118 * s * dt, Math.abs(R.stopX - R.x));
          R.x += R.dir * step;
          R.rot += (R.dir * step) / R.r;
          const total = Math.abs(R.stopX - R.startX) || 1;
          const p = clamp(Math.abs(R.x - R.startX) / total, 0, 1);
          R.r = lerp(R.r0, R.r1, easeOut(p));
          for (let c = g.col(R.x - R.r * 0.5); c <= g.col(R.x + R.r * 0.5); c++) {
            if (c >= 0 && c < g.n) g.h[c] = Math.max(0.5, g.h[c] - g.h[c] * 4 * dt);
          }
          g.dirty = true;
          R.y = g.topAt(R.x) - R.r * 0.88;
          if (Math.abs(R.x - R.stopX) < 0.5) {
            if (b.stage === 0) {
              b.sm = this.newSnowman(b);
              this.snowmen.push(b.sm);
              this.puff(b.x, g.y - 2, 4 * s, 10);
              b.stage = 1;
              b.roller = null;
              b.wait = 0.7;
            } else {
              R.state = 'hop';
              R.hop = 0;
              R.hx0 = R.x;
              // yüzlü kafa, zıplayışın sonunda dik dursun diye en yakın tam tura döner
              R.rot0 = R.rot;
              R.rot1 = Math.round(R.rot / TAU) * TAU + R.dir * TAU;
              R.hy0 = R.y;
            }
          }
        } else {
          R.hop += dt / 0.6;
          const t = Math.min(1, R.hop);
          const geo = this.groundGeo(b.sm);
          const ty = b.stage === 1 ? geo.mY : geo.hY;
          R.x = lerp(R.hx0, b.x, t);
          R.y = lerp(R.hy0, ty, easeOut(t)) - Math.sin(Math.PI * t) * Math.max(R.r * 1.6, 22 * s);
          R.rot = lerp(R.rot0, R.rot1, easeOut(t));
          if (t >= 1) {
            if (b.stage === 1) b.sm.hasMid = true;
            else { b.sm.hasHead = true; b.sm.deco = 0; }
            b.sm.bump = 1;
            this.puff(b.x, ty, R.r * 0.5, 8);
            b.stage++;
            b.roller = null;
            b.wait = 0.6;
            if (b.stage === 3) this.build = null;
          }
        }
      } else if (b.wait > 0) {
        b.wait -= dt;
      } else if (b.stage === 1) {
        const dir = -b.firstDir;
        this.newRoller(b, b.midR, dir, b.x - dir * (b.baseR + b.midR) * 0.96);
      } else if (b.stage === 2) {
        const dir = b.firstDir;
        this.newRoller(b, b.headR, dir, b.x - dir * (b.baseR + b.headR) * 0.96);
      }
    }
    newSnowman(b) {
      return {
        x: b.x, baseR: b.baseR, midR: b.midR, headR: b.headR,
        face: Math.random() < 0.5 ? -1 : 1,
        hasMid: false, hasHead: false, deco: -1,
        hat: pick(HATS), scarf: pick(SCARVES),
        hatState: 'none', hatY: 0, hatVy: 0, hatRot: 0, hatSpin: 0,
        blinkT: rand(2, 5), blinkDur: 0, waveT: 999, waving: 0,
        age: 0, life: rand(900, 1500), melt: 0, bump: 0, ph: rand(0, TAU),
      };
    }
    updateSnowmen(dt) {
      const g = this.ground, s = this.s;
      if (!g) return;
      if (this.settings.snowman) {
        if (this.build) {
          if (!this.build.sm || this.snowmen.includes(this.build.sm)) this.stepBuild(dt);
          else this.build = null;
        } else {
          this.smCool -= dt;
          const alive = this.snowmen.filter((m) => !m.melting).length;
          if (this.smCool <= 0 && alive < this.maxSnowmen() && (g.avg > 2.2 || this.t > 40)) {
            this.smCool = rand(25, 60);
            this.startBuild();
          }
        }
      }
      for (let i = this.snowmen.length - 1; i >= 0; i--) {
        const sm = this.snowmen[i];
        sm.age += dt;
        sm.bump = Math.max(0, sm.bump - dt * 4);
        const geo = this.groundGeo(sm);
        if (sm.hasHead && !sm.melting) {
          sm.deco += dt;
          if (sm.deco > 3.8 && sm.hatState === 'none') {
            sm.hatState = 'fall';
            sm.hatY = -60;
            sm.hatVy = 0;
            sm.hatRot = rand(-2, 2);
            sm.hatSpin = rand(3, 6) * (Math.random() < 0.5 ? -1 : 1);
          }
          if (sm.hatState === 'fall') {
            sm.hatVy = Math.min(sm.hatVy + 700 * dt, 900);
            sm.hatY += sm.hatVy * dt;
            sm.hatRot += sm.hatSpin * dt;
            const target = geo.hY - sm.headR * 0.78;
            if (sm.hatY >= target - 80 * s) {
              sm.hatRot = lerp(sm.hatRot, -0.14 * sm.face, Math.min(1, dt * 10));
              sm.hatSpin *= 0.85;
            }
            if (sm.hatY >= target) {
              sm.hatState = 'on';
              sm.bump = 0.8;
              sm.waveT = 0.5;
              for (let k = 0; k < 14; k++) {
                const a = rand(0, TAU), d = rand(0.6, 1.6) * sm.headR * 1.6;
                this.glints.push({ x: sm.x + Math.cos(a) * d, y: geo.hY + Math.sin(a) * d, life: -rand(0, 0.5), max: rand(0.6, 1.1), r: rand(1.8, 3.2) * s });
              }
            }
          }
          if (sm.hatState === 'on') {
            sm.waveT -= dt;
            if (sm.waveT < 0 && sm.waving <= 0) { sm.waving = 1.8; sm.waveT = rand(18, 40); }
          }
        }
        if (sm.waving > 0) sm.waving -= dt;
        sm.blinkT -= dt;
        if (sm.blinkT < 0) { sm.blinkDur = 0.15; sm.blinkT = rand(2.5, 6.5); }
        if (sm.blinkDur > 0) sm.blinkDur -= dt;
        if (sm.age > sm.life) sm.melting = true;
        if (sm.melting) {
          sm.melt += dt / (sm.forceMelt ? 2 : 8);
          if (sm.melt >= 1) {
            for (let x = sm.x - sm.baseR * 1.4; x <= sm.x + sm.baseR * 1.4; x += 6) g.deposit(x, 30 * s);
            this.snowmen.splice(i, 1);
            if (this.build && this.build.sm === sm) this.build = null;
            this.smCool = Math.min(this.smCool, rand(15, 30));
          }
        }
      }
    }

    /* ---------- çizim ---------- */
    draw() {
      const ctx = this.ctx, dpr = this.dpr, s = this.s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.cv.width, this.cv.height);

      // yüzey önbelleklerini en fazla 10 Hz yenile
      this.renderT -= this.settings.saver ? 1 / 30 : 1 / 60;
      if (this.renderT <= 0) {
        this.renderT = 0.09;
        for (const c of this.caps.values()) if (c.dirty) c.render(dpr);
        if (this.ground && this.ground.dirty) this.ground.render(dpr);
      }

      this.drawFlakes(0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;

      for (let i = this.capOrder.length - 1; i >= 0; i--) this.capOrder[i].draw(ctx, dpr);
      for (const b of this.balls) Art.drawSnowBall(ctx, b.x, b.y, b.r, b.rot);
      if (this.ground) this.ground.draw(ctx, dpr);

      // kardan adamlar
      if (this.ground) {
        for (const sm of this.snowmen) {
          const sway = Math.sin(this.t * 0.9 + sm.ph) * 0.018;
          let wave = 0;
          if (sm.waving > 0) {
            const k = sm.waving / 1.8;
            wave = (0.35 + 0.4 * Math.sin((1.8 - sm.waving) * 13)) * Math.sin(Math.PI * k);
          }
          Art.drawSnowman(ctx, {
            x: sm.x, y: this.ground.y, baseR: sm.baseR, midR: sm.midR, headR: sm.headR,
            face: sm.face, hasMid: sm.hasMid, hasHead: sm.hasHead,
            deco: sm.hasHead ? sm.deco : -1,
            blink: sm.blinkDur > 0 ? 0.12 : 1, wave, sway, melt: sm.melt, bump: sm.bump,
            hat: sm.hatState === 'on' ? sm.hat : null, scarf: sm.scarf, time: this.t, wind: this.wind,
            photo: this.face,
          });
          if (sm.hatState === 'fall') Art.drawHat(ctx, sm.hat, sm.x, sm.hatY, sm.headR, sm.hatRot, sm.face);
        }
        if (this.build && this.build.roller) {
          const R = this.build.roller;
          if (R.state === 'roll') {
            ctx.beginPath();
            ctx.ellipse(R.x, this.ground.y, R.r * 0.9, R.r * 0.15, 0, 0, TAU);
            ctx.fillStyle = 'rgba(30,45,95,0.2)';
            ctx.fill();
          }
          const isHead = this.build.stage === 2;
          Art.drawSnowBall(ctx, R.x, R.y, R.r, R.rot, isHead ? this.face : null);
        }
      }

      this.drawPlow(ctx);

      // duman
      for (const p of this.smoke) {
        const a = 0.32 * (1 - p.life / p.max);
        ctx.globalAlpha = a;
        ctx.drawImage(this.sprites.soft, p.x - p.r * 2, p.y - p.r * 2, p.r * 4, p.r * 4);
      }
      // kar parçaları
      ctx.globalAlpha = 1;
      for (const c of this.chunks) {
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.r, c.r * 0.85, c.rot, 0, TAU);
        ctx.fillStyle = Art.ballGradient(ctx, c.x, c.y, c.r);
        ctx.fill();
      }
      // toz
      for (const p of this.powder) {
        ctx.globalAlpha = 0.9 * (1 - p.life / p.max);
        ctx.drawImage(this.sprites.dot, p.x - p.r * 1.5, p.y - p.r * 1.5, p.r * 3, p.r * 3);
      }
      // parıltılar
      ctx.fillStyle = '#ffffff';
      for (const g of this.glints) {
        if (g.life < 0) continue;
        const a = Math.sin((Math.PI * g.life) / g.max);
        ctx.globalAlpha = a * 0.95;
        const r = g.r * (0.6 + a * 0.6), x = g.x, y = g.y;
        ctx.beginPath();
        ctx.moveTo(x, y - r * 2.4);
        ctx.quadraticCurveTo(x, y, x + r * 2.4, y);
        ctx.quadraticCurveTo(x, y, x, y + r * 2.4);
        ctx.quadraticCurveTo(x, y, x - r * 2.4, y);
        ctx.quadraticCurveTo(x, y, x, y - r * 2.4);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      this.drawFlakes(1);
      this.drawFlakes(2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    }

    drawFlakes(layer) {
      const ctx = this.ctx, dpr = this.dpr;
      const spr = layer === 2 ? this.sprites.soft : this.sprites.dot;
      const k = layer === 2 ? 3.4 : 2.6;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const f of this.flakes) {
        if (f.layer !== layer) continue;
        ctx.globalAlpha = f.a;
        if (f.crystal) {
          const c = Math.cos(f.rot) * dpr, sn = Math.sin(f.rot) * dpr, sz = f.r * 4.4;
          ctx.setTransform(c, sn, -sn, c, f.x * dpr, f.y * dpr);
          ctx.drawImage(this.sprites.crystal, -sz / 2, -sz / 2, sz, sz);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        } else {
          const sz = f.r * k;
          ctx.drawImage(spr, f.x - sz / 2, f.y - sz / 2, sz, sz);
        }
      }
    }

    drawPlow(ctx) {
      const g = this.ground, p = this.plow, s = this.s;
      if (!g || !this.settings.plow || p.state === 'off' || g.w < 260 * s) return;
      const t = this.t;
      ctx.save();
      ctx.translate(p.x, g.y);
      ctx.scale(p.dir * s, s);

      // farın ışık konisi
      const cone = ctx.createLinearGradient(24, 0, 95, 0);
      cone.addColorStop(0, 'rgba(255,244,200,0.32)');
      cone.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(24, -29);
      ctx.lineTo(95, -40);
      ctx.lineTo(95, -10);
      ctx.lineTo(24, -25);
      ctx.closePath();
      ctx.fill();

      // gölge
      ctx.fillStyle = 'rgba(20,30,60,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 52, 4, 0, 0, TAU);
      ctx.fill();

      // paletler
      ctx.fillStyle = '#23262e';
      ctx.beginPath();
      ctx.roundRect(-43, -15, 76, 15, 7.5);
      ctx.fill();
      ctx.strokeStyle = '#444a56';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.2;
      const off = (p.wheel * 5) % 7;
      ctx.beginPath();
      for (let x = -40 + off; x < 30; x += 7) { ctx.moveTo(x, -15); ctx.lineTo(x, -13); ctx.moveTo(x, -2); ctx.lineTo(x, 0); }
      ctx.stroke();
      for (const wx of [-33, -17, -1, 15, 25]) {
        const r = wx === 25 ? 5.5 : 5;
        ctx.beginPath();
        ctx.arc(wx, -7.5, r, 0, TAU);
        ctx.fillStyle = '#cfd4dc';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(wx, -7.5, r * 0.55, 0, TAU);
        ctx.fillStyle = '#7e8591';
        ctx.fill();
        ctx.strokeStyle = '#3a3f48';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = p.wheel + (k * TAU) / 3;
          ctx.moveTo(wx, -7.5);
          ctx.lineTo(wx + Math.cos(a) * r * 0.9, -7.5 + Math.sin(a) * r * 0.9);
        }
        ctx.stroke();
      }

      // gövde
      let gr = ctx.createLinearGradient(0, -34, 0, -14);
      gr.addColorStop(0, '#ffe066');
      gr.addColorStop(1, '#f0ac12');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.roundRect(-41, -33, 66, 19, 4);
      ctx.fill();
      ctx.fillStyle = '#c4870a';
      ctx.fillRect(-41, -18, 66, 3.5);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(-38, -31.5, 60, 1.6);
      // ikaz şeritleri
      ctx.save();
      ctx.beginPath();
      ctx.rect(-41, -18, 12, 3.5);
      ctx.clip();
      ctx.fillStyle = '#1f2128';
      for (let x = -44; x < -28; x += 4) {
        ctx.beginPath();
        ctx.moveTo(x, -14.5); ctx.lineTo(x + 2, -14.5); ctx.lineTo(x + 4, -18); ctx.lineTo(x + 2, -18);
        ctx.fill();
      }
      ctx.restore();
      // motor kaputu
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.roundRect(2, -39, 22, 8, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (let x = 6; x < 22; x += 4) ctx.fillRect(x, -37, 1.5, 4);

      // kabin
      gr = ctx.createLinearGradient(-36, -62, 2, -32);
      gr.addColorStop(0, '#ffe58a');
      gr.addColorStop(1, '#f3b21d');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-36, -32);
      ctx.lineTo(-36, -58);
      ctx.quadraticCurveTo(-36, -61, -33, -61);
      ctx.lineTo(-7, -61);
      ctx.quadraticCurveTo(-4, -61, -3, -58);
      ctx.lineTo(3, -32);
      ctx.closePath();
      ctx.fill();
      // cam
      gr = ctx.createLinearGradient(-30, -57, -6, -35);
      gr.addColorStop(0, '#d7f0ff');
      gr.addColorStop(1, '#5aa6e0');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-31, -36);
      ctx.lineTo(-31, -56);
      ctx.lineTo(-8.5, -56);
      ctx.lineTo(-3.5, -36);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d9971a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-19, -56);
      ctx.lineTo(-19, -36);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(-28, -38); ctx.lineTo(-22, -54); ctx.lineTo(-19.5, -54); ctx.lineTo(-25.5, -38);
      ctx.fill();
      // tavan
      ctx.fillStyle = '#e6a20f';
      ctx.beginPath();
      ctx.roundRect(-38, -64, 37, 4.5, 2);
      ctx.fill();
      // tepe lambası
      const flash = 0.5 + 0.5 * Math.sin(t * 9);
      const bg = ctx.createRadialGradient(-20, -67, 0, -20, -67, 26);
      bg.addColorStop(0, `rgba(255,170,40,${0.6 * flash})`);
      bg.addColorStop(1, 'rgba(255,170,40,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(-20, -67, 26, 0, TAU);
      ctx.fill();
      ctx.fillStyle = flash > 0.5 ? '#ffb22e' : '#e07b10';
      ctx.beginPath();
      ctx.arc(-20, -64.5, 4, Math.PI, 0);
      ctx.fill();
      // egzoz
      ctx.fillStyle = '#4a4f59';
      ctx.fillRect(10, -51, 3.5, 13);
      ctx.fillStyle = '#2f333b';
      ctx.fillRect(9.3, -52.5, 4.9, 2);
      // far
      ctx.fillStyle = '#fff6c7';
      ctx.beginPath();
      ctx.arc(24, -27, 2.6, 0, TAU);
      ctx.fill();
      // kol
      ctx.fillStyle = '#5b616c';
      ctx.beginPath();
      ctx.moveTo(22, -21); ctx.lineTo(35, -24); ctx.lineTo(35, -16); ctx.lineTo(22, -14);
      ctx.closePath();
      ctx.fill();
      // bıçak
      gr = ctx.createLinearGradient(33, 0, 50, 0);
      gr.addColorStop(0, '#eef1f5');
      gr.addColorStop(1, '#858d99');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(34, -37);
      ctx.quadraticCurveTo(45, -22, 39, -1);
      ctx.lineTo(48, -1);
      ctx.quadraticCurveTo(53, -21, 42, -39);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5f6672';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#f0b417';
      ctx.fillRect(38.5, -4, 9.5, 3);
      ctx.restore();

      // bıçağın önündeki kar yığını
      if (p.state === 'drive' && p.load > 2) {
        const ph = this.pileH(), pw = ph * 2.3;
        const bx = p.x + p.dir * 47 * s, d = p.dir;
        ctx.save();
        const pg = ctx.createLinearGradient(0, g.y - ph, 0, g.y);
        pg.addColorStop(0, '#ffffff');
        pg.addColorStop(1, '#d3e0f3');
        ctx.fillStyle = pg;
        ctx.shadowColor = 'rgba(25,45,90,0.35)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.moveTo(bx - d * 3 * s, g.y);
        ctx.quadraticCurveTo(bx - d * 2 * s, g.y - ph * 1.15, bx + d * pw * 0.42, g.y - ph);
        ctx.quadraticCurveTo(bx + d * pw * 0.92, g.y - ph * 0.82, bx + d * pw, g.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  window.SnowEngine = SnowEngine;
})();
