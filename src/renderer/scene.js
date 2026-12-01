/* Kar Yağıyor — kış gecesi duvar kağıdı ressamı.
   Suluboya hissinde: yıldızlı gece, hilal, ışıl ışıl çam ağacı, hediyeler, kardan adamlar, kulübe. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function paintWinterScene(ctx, W, H, seed) {
    if (!(W > 10 && H > 10)) return;
    const R = mulberry32(seed || 2026);
    const rr = (a, b) => a + R() * (b - a);
    const pickR = (arr) => arr[Math.floor(R() * arr.length)];
    const u = H / 1080;
    const horizon = H * 0.66;
    const groundTop = H * 0.72;

    const glow = (x, y, r, color, alpha) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color.replace('A', alpha));
      g.addColorStop(1, color.replace('A', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    };

    /* ---- gökyüzü ---- */
    let g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#060a22');
    g.addColorStop(0.32, '#10184a');
    g.addColorStop(0.58, '#25307a');
    g.addColorStop(0.72, '#4a4f9c');
    g.addColorStop(1, '#6b6db3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // suluboya bulut lekeleri
    for (let i = 0; i < 70; i++) {
      const x = rr(-0.1, 1.1) * W, y = rr(-0.05, 0.7) * H, r = rr(90, 340) * u;
      const c = pickR(['rgba(70,95,190,A)', 'rgba(120,80,175,A)', 'rgba(40,60,140,A)', 'rgba(150,120,210,A)']);
      glow(x, y, r, c, rr(0.04, 0.11));
    }
    // samanyolu bandı
    ctx.save();
    ctx.translate(W * 0.55, H * 0.25);
    ctx.rotate(-0.35);
    for (let i = 0; i < 26; i++) glow(rr(-0.7, 0.7) * W, rr(-50, 50) * u, rr(80, 200) * u, 'rgba(170,175,255,A)', 0.045);
    for (let i = 0; i < 1400; i++) {
      const x = rr(-0.7, 0.7) * W, y = (R() + R() + R() - 1.5) * 90 * u;
      ctx.fillStyle = `rgba(255,255,255,${rr(0.15, 0.6)})`;
      ctx.fillRect(x, y, rr(0.6, 1.6) * u, rr(0.6, 1.6) * u);
    }
    ctx.restore();

    /* ---- yıldızlar ---- */
    const nStars = Math.floor((W * H) / 2200);
    for (let i = 0; i < nStars; i++) {
      const y = Math.pow(R(), 1.4) * horizon;
      ctx.fillStyle = `rgba(255,255,${rr(220, 255) | 0},${rr(0.2, 0.9)})`;
      const s = rr(0.6, 1.9) * u;
      ctx.fillRect(rr(0, W), y, s, s);
    }
    for (let i = 0; i < 90; i++) {
      const x = rr(0, W), y = Math.pow(R(), 1.3) * horizon * 0.95, r = rr(4, 11) * u;
      glow(x, y, r, 'rgba(255,250,225,A)', rr(0.35, 0.8));
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r * 0.18, 0, TAU);
      ctx.fill();
    }
    // ışık çarpıları
    const flare = (x, y, L, a) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [dx, dy, len] of [[1, 0, L], [0, 1, L], [0.7, 0.7, L * 0.45], [0.7, -0.7, L * 0.45]]) {
        const lg = ctx.createLinearGradient(x - dx * len, y - dy * len, x + dx * len, y + dy * len);
        lg.addColorStop(0, 'rgba(255,245,220,0)');
        lg.addColorStop(0.5, `rgba(255,245,220,${a})`);
        lg.addColorStop(1, 'rgba(255,245,220,0)');
        ctx.strokeStyle = lg;
        ctx.lineWidth = 1.6 * u;
        ctx.beginPath();
        ctx.moveTo(x - dx * len, y - dy * len);
        ctx.lineTo(x + dx * len, y + dy * len);
        ctx.stroke();
      }
      glow(x, y, L * 0.25, 'rgba(255,250,230,A)', a);
      ctx.restore();
    };
    for (let i = 0; i < 6; i++) {
      const x = rr(0.05, 0.95) * W, y = rr(0.04, 0.45) * H;
      if (Math.hypot(x - W * 0.64, y - H * 0.2) < 130 * u) continue;
      flare(x, y, rr(18, 34) * u, rr(0.5, 0.85));
    }

    // altın beş köşeli yıldızlar
    const star5 = (x, y, r, rot) => {
      glow(x, y, r * 3.2, 'rgba(255,210,90,A)', 0.35);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const rad = k % 2 ? r * 0.45 : r;
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      const sg = ctx.createRadialGradient(0, -r * 0.2, 0, 0, 0, r);
      sg.addColorStop(0, '#fff7c2');
      sg.addColorStop(1, '#ffc23a');
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.restore();
    };
    for (let i = 0, placed = 0; i < 40 && placed < 7; i++) {
      const x = rr(0.04, 0.96) * W, y = rr(0.05, 0.42) * H;
      if (Math.abs(x - W * 0.3) < W * 0.08) continue; // ağacın tepe yıldızı
      if (Math.hypot(x - W * 0.64, y - H * 0.2) < 170 * u) continue; // ay
      star5(x, y, rr(11, 22) * u, rr(-0.4, 0.4));
      placed++;
    }

    /* ---- hilal ---- */
    const mx = W * 0.64, my = H * 0.2, mr = 58 * u;
    glow(mx, my, mr * 5, 'rgba(255,236,180,A)', 0.22);
    glow(mx, my, mr * 2.2, 'rgba(255,240,200,A)', 0.3);
    const mc = document.createElement('canvas');
    mc.width = mc.height = Math.ceil(mr * 2.4);
    const m = mc.getContext('2d');
    const c0 = mc.width / 2;
    const mg = m.createRadialGradient(c0 - mr * 0.3, c0 - mr * 0.3, 0, c0, c0, mr);
    mg.addColorStop(0, '#fffbe6');
    mg.addColorStop(1, '#ffe08a');
    m.fillStyle = mg;
    m.beginPath();
    m.arc(c0, c0, mr, 0, TAU);
    m.fill();
    m.globalCompositeOperation = 'destination-out';
    m.beginPath();
    m.arc(c0 + mr * 0.48, c0 - mr * 0.22, mr * 0.92, 0, TAU);
    m.fill();
    ctx.drawImage(mc, mx - c0, my - c0);

    /* ---- uzak dağlar ve tepeler ---- */
    const ridge = (y0, amp, rough, seedOff) => {
      const pts = [];
      const n = 64;
      let v = 0;
      for (let i = 0; i <= n; i++) {
        v += (R() - 0.5) * rough;
        v *= 0.9;
        pts.push([(i / n) * W, y0 + Math.sin(i * 0.23 + seedOff) * amp + Math.sin(i * 0.61 + seedOff * 2) * amp * 0.4 + v * amp]);
      }
      return pts;
    };
    const fillRidge = (pts, top, bot, c1, c2) => {
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.lineTo(W, H);
      ctx.closePath();
      const lg = ctx.createLinearGradient(0, top, 0, bot);
      lg.addColorStop(0, c1);
      lg.addColorStop(1, c2);
      ctx.fillStyle = lg;
      ctx.fill();
    };
    const mount = ridge(horizon - 60 * u, 45 * u, 1.4, 1);
    fillRidge(mount, horizon - 130 * u, horizon + 40 * u, '#8a92d6', '#3a4186');
    // dağ zirvelerinde kar
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (const [x, y] of mount) ctx.lineTo(x, y);
    ctx.lineTo(W, H);
    ctx.clip();
    ctx.strokeStyle = 'rgba(225,232,255,0.55)';
    ctx.lineWidth = 5 * u;
    ctx.beginPath();
    mount.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 2 * u) : ctx.moveTo(x, y + 2 * u)));
    ctx.stroke();
    ctx.restore();

    const hills = ridge(horizon, 18 * u, 0.6, 4);
    fillRidge(hills, horizon - 30 * u, horizon + 80 * u, '#a3abe6', '#5a62aa');

    // tepe üzerinde çam siluetleri
    const pine = (x, y, h, col, snow) => {
      const w = h * 0.42;
      for (let k = 0; k < 4; k++) {
        const ty = y - h + (k * h) / 4.2, tw = w * (0.4 + k * 0.2);
        ctx.beginPath();
        ctx.moveTo(x, ty);
        ctx.lineTo(x - tw, ty + h * 0.34);
        ctx.lineTo(x + tw, ty + h * 0.34);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
        if (snow) {
          ctx.beginPath();
          ctx.moveTo(x, ty);
          ctx.lineTo(x - tw * 0.55, ty + h * 0.2);
          ctx.quadraticCurveTo(x, ty + h * 0.14, x + tw * 0.4, ty + h * 0.18);
          ctx.closePath();
          ctx.fillStyle = 'rgba(230,236,255,0.75)';
          ctx.fill();
        }
      }
    };
    for (let i = 0; i < 70; i++) {
      const x = rr(0, W);
      if (x > W * 0.18 && x < W * 0.45) continue;
      const idx = Math.min(hills.length - 1, Math.round((x / W) * (hills.length - 1)));
      pine(x, hills[idx][1] + rr(4, 26) * u, rr(22, 55) * u, pickR(['#2c3670', '#323d7c', '#283063']), true);
    }

    /* ---- karlı zemin ---- */
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, groundTop + 10 * u);
    for (let i = 0; i <= 40; i++) {
      const x = (i / 40) * W;
      ctx.lineTo(x, groundTop + Math.sin(i * 0.5) * 9 * u + Math.sin(i * 1.3) * 4 * u);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    g = ctx.createLinearGradient(0, groundTop - 10 * u, 0, H);
    g.addColorStop(0, '#b4bdf0');
    g.addColorStop(0.35, '#d8defa');
    g.addColorStop(1, '#eef1ff');
    ctx.fillStyle = g;
    ctx.fill();
    // yumuşak kar tümsekleri ve mavi gölgeler
    for (let i = 0; i < 18; i++) {
      const x = rr(0, W), y = rr(groundTop + 30 * u, H), rx = rr(120, 380) * u;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, rx * 0.12, 0, 0, TAU);
      ctx.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(110,120,205,0.12)';
      ctx.fill();
    }

    /* ---- buzlu ışıltılı ağaçlar (kenarlar) ---- */
    const frostTree = (x, y, h) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(220,228,255,0.35)';
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - h * 0.55);
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const by = y - h * rr(0.25, 0.55);
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.quadraticCurveTo(x + rr(-0.3, 0.3) * h, by - h * 0.15, x + rr(-0.45, 0.45) * h, by - h * rr(0.25, 0.45));
        ctx.stroke();
      }
      const cy = y - h * 0.68, rx = h * 0.42, ry = h * 0.36;
      glow(x, cy, rx * 1.6, 'rgba(160,175,255,A)', 0.18);
      for (let k = 0; k < 420; k++) {
        const a = rr(0, TAU), d = Math.sqrt(R());
        const px = x + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d;
        const col = pickR(['200,212,255', '232,238,255', '160,178,245', '255,255,255', '190,170,250']);
        ctx.fillStyle = `rgba(${col},${rr(0.08, 0.32)})`;
        ctx.beginPath();
        ctx.arc(px, py, rr(1.5, 6) * u, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    };
    frostTree(W * 0.05, groundTop + 40 * u, 260 * u);
    frostTree(W * 0.12, groundTop + 20 * u, 190 * u);
    frostTree(W * 0.93, groundTop + 50 * u, 240 * u);

    /* ---- kulübe ---- */
    const cabin = (x, y, s) => {
      glow(x, y - 40 * s, 170 * s, 'rgba(255,190,100,A)', 0.22);
      ctx.fillStyle = '#5a3d4f';
      ctx.fillRect(x - 60 * s, y - 70 * s, 120 * s, 70 * s);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let k = 1; k < 6; k++) ctx.fillRect(x - 60 * s, y - 70 * s + k * 12 * s, 120 * s, 1.5 * s);
      // pencereler
      for (const wx of [-35, 18]) {
        glow(x + (wx + 9) * s, y - 38 * s, 45 * s, 'rgba(255,200,110,A)', 0.55);
        ctx.fillStyle = '#ffd47a';
        ctx.fillRect(x + wx * s, y - 50 * s, 18 * s, 22 * s);
        ctx.fillStyle = '#5a3d4f';
        ctx.fillRect(x + (wx + 8) * s, y - 50 * s, 2 * s, 22 * s);
        ctx.fillRect(x + wx * s, y - 40 * s, 18 * s, 2 * s);
      }
      // baca ve duman
      ctx.fillStyle = '#4a3140';
      ctx.fillRect(x + 25 * s, y - 120 * s, 16 * s, 40 * s);
      ctx.strokeStyle = 'rgba(210,215,240,0.25)';
      ctx.lineWidth = 9 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 33 * s, y - 125 * s);
      ctx.bezierCurveTo(x + 10 * s, y - 165 * s, x + 70 * s, y - 190 * s, x + 40 * s, y - 240 * s);
      ctx.stroke();
      // karlı çatı
      ctx.fillStyle = '#3d2a3a';
      ctx.beginPath();
      ctx.moveTo(x - 75 * s, y - 66 * s);
      ctx.lineTo(x, y - 118 * s);
      ctx.lineTo(x + 75 * s, y - 66 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f4f6ff';
      ctx.beginPath();
      ctx.moveTo(x - 82 * s, y - 62 * s);
      ctx.lineTo(x, y - 124 * s);
      ctx.lineTo(x + 82 * s, y - 62 * s);
      ctx.quadraticCurveTo(x + 60 * s, y - 70 * s, x + 50 * s, y - 64 * s);
      ctx.quadraticCurveTo(x + 20 * s, y - 80 * s, x - 10 * s, y - 72 * s);
      ctx.quadraticCurveTo(x - 50 * s, y - 72 * s, x - 82 * s, y - 62 * s);
      ctx.fill();
      // önündeki kar
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.ellipse(x, y, 95 * s, 12 * s, 0, 0, TAU);
      ctx.fill();
    };
    cabin(W * 0.8, groundTop + 18 * u, 0.85 * u);

    /* ---- büyük çam ağacı ---- */
    const tx = W * 0.3, tBase = H * 0.84, th = H * 0.6, tTop = tBase - th;
    const halfW = (y) => clamp01((y - tTop) / th) * th * 0.36;
    glow(tx, tBase - th * 0.4, th * 0.75, 'rgba(255,185,110,A)', 0.32);
    glow(tx, tBase - 10 * u, th * 0.55, 'rgba(255,210,140,A)', 0.4);
    // gövde
    ctx.fillStyle = '#5b3520';
    ctx.fillRect(tx - 12 * u, tBase - 40 * u, 24 * u, 44 * u);

    const tiers = 8;
    for (let i = tiers - 1; i >= 0; i--) {
      const yT = tTop + (th * 0.92 * i) / tiers;
      const yB = tTop + (th * 0.92 * (i + 1.35)) / tiers;
      const hw = halfW(yB) * 1.05;
      // gövde lekesi
      ctx.beginPath();
      ctx.moveTo(tx, yT);
      ctx.quadraticCurveTo(tx - hw * 0.5, yB - (yB - yT) * 0.35, tx - hw, yB);
      for (let k = 0; k <= 10; k++) {
        const x = tx - hw + (k / 10) * hw * 2;
        ctx.lineTo(x, yB - (k % 2 ? 0 : (yB - yT) * 0.12) + Math.abs(x - tx) * 0.02);
      }
      ctx.quadraticCurveTo(tx + hw * 0.5, yB - (yB - yT) * 0.35, tx, yT);
      ctx.closePath();
      const tg = ctx.createRadialGradient(tx, yB - (yB - yT) * 0.3, 0, tx, yB, hw * 1.1);
      tg.addColorStop(0, 'rgba(255,232,160,0.95)');
      tg.addColorStop(0.45, 'rgba(250,180,205,0.85)');
      tg.addColorStop(1, 'rgba(170,150,235,0.7)');
      ctx.fillStyle = tg;
      ctx.fill();
      // suluboya fırça darbeleri: kısa, kalın, aşağı sarkan dallar
      const tierH = yB - yT;
      const colorFor = (dist) => {
        const roll = R();
        if (roll < 0.07) return pickR(['#2f8f7a', '#2a6f86', '#3d7c62']);
        if (roll < 0.13) return pickR(['#d9467a', '#e2577f', '#b04ab8']);
        if (dist < 0.4) return pickR(['#fff3c4', '#ffd36e', '#ffb04a', '#ff9a3d', '#fff8e6']);
        if (dist < 0.75) return pickR(['#ffc78a', '#ffd1ea', '#ffb3c8', '#fff3c4', '#f6a6d6']);
        return pickR(['#f6a6d6', '#c9a8ff', '#ffffff', '#e5c9ff', '#ff9ec2']);
      };
      const N = 70 + i * 40;
      ctx.lineCap = 'round';
      for (let k = 0; k < N; k++) {
        const side = R() < 0.5 ? -1 : 1;
        const along = Math.pow(R(), 0.7);
        const sy = yT + tierH * (0.15 + along * 0.6);
        const reach = halfW(sy + tierH * 0.3) * 1.05;
        const sx = tx + side * reach * rr(0, 0.75) * along;
        const len = tierH * rr(0.25, 0.55);
        const ex = sx + side * len * rr(0.5, 1.1), ey = sy + len * rr(0.35, 0.7);
        if (Math.abs(ex - tx) > reach * 1.08) continue;
        ctx.strokeStyle = colorFor(Math.abs(sx - tx) / Math.max(1, reach));
        ctx.globalAlpha = rr(0.3, 0.7);
        ctx.lineWidth = rr(3, 9) * u;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo((sx + ex) / 2 + side * len * 0.15, sy - len * 0.05, ex, ey);
        ctx.stroke();
      }
      // dal uçlarında yumuşak lekeler
      for (let k = 0; k < 26 + i * 6; k++) {
        const side = R() < 0.5 ? -1 : 1;
        const y = yB - tierH * rr(0, 0.3);
        const x = tx + side * halfW(y) * rr(0.55, 1.0);
        ctx.fillStyle = colorFor(rr(0.5, 1));
        ctx.globalAlpha = rr(0.25, 0.55);
        ctx.beginPath();
        ctx.ellipse(x, y, rr(5, 13) * u, rr(3, 7) * u, side * 0.5, 0, TAU);
        ctx.fill();
      }
      // dal altlarında gölge
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#7d5bb8';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const x = tx - hw * 0.9 + (k / 8) * hw * 1.8;
        const y = yB - tierH * 0.06 + Math.sin(k * 1.7) * 3 * u;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // iç parıltı
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 12; k++) {
      const y = rr(tTop + th * 0.2, tBase - th * 0.1);
      glow(tx + rr(-0.4, 0.4) * halfW(y), y, rr(30, 70) * u, 'rgba(255,170,80,A)', 0.18);
    }
    ctx.restore();

    // ışık zincirleri
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let gi = 0; gi < 6; gi++) {
      const y0 = tTop + th * (0.14 + gi * 0.13);
      const dy = th * 0.07;
      const hw0 = halfW(y0);
      const steps = Math.max(6, Math.floor((hw0 * 2) / (16 * u)));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const y = y0 + t * dy + Math.sin(t * Math.PI) * dy * 0.6;
        const x = tx - halfW(y) * 0.92 + t * halfW(y) * 1.84;
        const col = pickR(['255,236,150', '255,214,120', '255,250,220', '255,170,120']);
        glow(x, y, 9 * u, `rgba(${col},A)`, 0.55);
        ctx.fillStyle = '#fffbe8';
        ctx.beginPath();
        ctx.arc(x, y, 1.9 * u, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    // süs topları
    const insideTree = (x, y) => y > tTop + th * 0.12 && y < tBase - th * 0.08 && Math.abs(x - tx) < halfW(y) * 0.8;
    let placed = 0;
    for (let k = 0; k < 200 && placed < 18; k++) {
      const y = rr(tTop, tBase), x = tx + rr(-1, 1) * halfW(y);
      if (!insideTree(x, y)) continue;
      placed++;
      const r = rr(7, 12) * u;
      const col = pickR([['#ff5a5f', '#b5121b'], ['#ffd56b', '#c9861b'], ['#ff8fc4', '#c23f86'], ['#8fd0ff', '#2f6fb8']]);
      ctx.strokeStyle = 'rgba(255,230,170,0.6)';
      ctx.lineWidth = 0.8 * u;
      ctx.beginPath();
      ctx.moveTo(x, y - r - 6 * u);
      ctx.lineTo(x, y - r);
      ctx.stroke();
      const bg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r);
      bg.addColorStop(0, col[0]);
      bg.addColorStop(1, col[1]);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e9c25a';
      ctx.fillRect(x - r * 0.3, y - r - 2 * u, r * 0.6, 3 * u);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.35, y - r * 0.38, r * 0.22, r * 0.14, -0.6, 0, TAU);
      ctx.fill();
    }
    // baston şekerler
    const cane = (x, y, s, flip) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(flip, 1);
      ctx.rotate(-0.35);
      ctx.lineCap = 'round';
      const path = () => {
        ctx.beginPath();
        ctx.moveTo(0, 30 * s);
        ctx.lineTo(0, -8 * s);
        ctx.arc(-7 * s, -8 * s, 7 * s, 0, Math.PI, true);
      };
      ctx.lineWidth = 5.5 * s;
      ctx.strokeStyle = '#ffffff';
      path();
      ctx.stroke();
      ctx.strokeStyle = '#e0242f';
      ctx.setLineDash([4 * s, 4 * s]);
      path();
      ctx.stroke();
      ctx.restore();
    };
    cane(tx + th * 0.08, tTop + th * 0.45, u, 1);
    cane(tx - th * 0.16, tTop + th * 0.66, u, -1);
    cane(tx + th * 0.2, tTop + th * 0.78, u, 1);
    // çobanpüskülleri
    const holly = (x, y, s) => {
      ctx.fillStyle = '#2e8b3e';
      for (const a of [-0.6, 0.6, 2.4]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(13 * s, 0, 13 * s, 5.5 * s, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      for (const [bx, by] of [[0, 0], [6, -4], [-5, -5]]) {
        ctx.fillStyle = '#e3262f';
        ctx.beginPath();
        ctx.arc(x + bx * s, y + by * s, 4 * s, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(x + (bx - 1.3) * s, y + (by - 1.3) * s, 1.2 * s, 0, TAU);
        ctx.fill();
      }
    };
    holly(tx - th * 0.1, tTop + th * 0.52, u);
    holly(tx + th * 0.22, tTop + th * 0.7, u);

    // tepe yıldızı
    const sx0 = tx, sy0 = tTop - 6 * u;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU + 0.2, L = (k % 2 ? 70 : 130) * u;
      const lg = ctx.createLinearGradient(sx0, sy0, sx0 + Math.cos(a) * L, sy0 + Math.sin(a) * L);
      lg.addColorStop(0, 'rgba(255,245,200,0.7)');
      lg.addColorStop(1, 'rgba(255,245,200,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 2 * u;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx0 + Math.cos(a) * L, sy0 + Math.sin(a) * L);
      ctx.stroke();
    }
    glow(sx0, sy0, 80 * u, 'rgba(255,230,150,A)', 0.55);
    ctx.restore();
    star5(sx0, sy0, 26 * u, 0);

    // hediyeler
    const gift = (x, y, w, h, body, ribbon) => {
      ctx.fillStyle = 'rgba(40,40,90,0.2)';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + 2 * u, w * 0.65, 5 * u, 0, 0, TAU);
      ctx.fill();
      const bg = ctx.createLinearGradient(x, 0, x + w, 0);
      bg.addColorStop(0, body[0]);
      bg.addColorStop(1, body[1]);
      ctx.fillStyle = bg;
      ctx.fillRect(x, y - h, w, h);
      ctx.fillStyle = body[0];
      ctx.fillRect(x - 3 * u, y - h - 7 * u, w + 6 * u, 9 * u);
      ctx.fillStyle = ribbon;
      ctx.fillRect(x + w / 2 - 4 * u, y - h - 7 * u, 8 * u, h + 7 * u);
      ctx.fillRect(x - 3 * u, y - h * 0.55, w + 6 * u, 6 * u);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + w / 2 + s * 9 * u, y - h - 12 * u, 9 * u, 5.5 * u, s * 0.5, 0, TAU);
        ctx.strokeStyle = ribbon;
        ctx.lineWidth = 3.5 * u;
        ctx.stroke();
      }
    };
    gift(tx - 120 * u, tBase + 8 * u, 62 * u, 48 * u, ['#e2333f', '#9e1520'], '#f5c542');
    gift(tx - 50 * u, tBase + 14 * u, 48 * u, 36 * u, ['#ffd25e', '#d39a1f'], '#d8263a');
    gift(tx + 10 * u, tBase + 10 * u, 70 * u, 56 * u, ['#e2333f', '#9e1520'], '#f5c542');
    gift(tx + 90 * u, tBase + 16 * u, 44 * u, 32 * u, ['#7b6be0', '#4a3aa8'], '#ffffff');

    /* ---- kardan adamlar ---- */
    const Art = window.SnowArt;
    if (Art) {
      Art.drawSnowman(ctx, {
        x: tx + th * 0.3, y: tBase + 22 * u, baseR: 46 * u, midR: 34 * u, headR: 25 * u, face: -1,
        hasMid: true, hasHead: true, hat: { type: 'top', band: '#c7232f' }, scarf: { c1: '#d8263a', c2: '#ffffff' },
      });
      Art.drawSnowman(ctx, {
        x: tx + th * 0.47, y: tBase + 30 * u, baseR: 34 * u, midR: 25 * u, headR: 19 * u, face: -1,
        hasMid: true, hasHead: true, hat: { type: 'beanie', c1: '#2f6fd0', c2: '#f4f6fa' }, scarf: { c1: '#2f8a52', c2: '#f2c84b' },
      });
    }

    /* ---- ön plandaki buzlu otlar ---- */
    const grass = (x, y, h) => {
      ctx.strokeStyle = 'rgba(200,210,255,0.55)';
      ctx.lineWidth = 1.2 * u;
      for (let k = 0; k < 7; k++) {
        const ex = x + rr(-0.4, 0.4) * h, ey = y - h * rr(0.5, 1);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (ex - x) * 0.2, y - h * 0.5, ex, ey);
        ctx.stroke();
        for (let d = 0; d < 4; d++) {
          ctx.fillStyle = `rgba(235,240,255,${rr(0.4, 0.9)})`;
          ctx.beginPath();
          ctx.arc(ex + rr(-6, 6) * u, ey + rr(-6, 6) * u, rr(1.2, 3) * u, 0, TAU);
          ctx.fill();
        }
      }
    };
    for (let i = 0; i < 9; i++) grass(W * rr(0.84, 0.99), H * rr(0.82, 0.95), rr(40, 90) * u);
    for (let i = 0; i < 5; i++) grass(W * rr(0.01, 0.1), H * rr(0.86, 0.96), rr(30, 70) * u);

    // karda parıltılar
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(255,255,255,${rr(0.3, 0.9)})`;
      const s = rr(0.8, 2) * u;
      ctx.fillRect(rr(0, W), rr(groundTop, H), s, s);
    }
    // donmuş kar taneleri
    for (let i = 0; i < 500; i++) {
      const x = rr(0, W), y = rr(0, H), r = rr(0.8, 3) * u;
      ctx.fillStyle = `rgba(255,255,255,${rr(0.25, 0.75)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }

    /* ---- vinyet ve kağıt dokusu ---- */
    g = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.8);
    g.addColorStop(0, 'rgba(5,8,30,0)');
    g.addColorStop(1, 'rgba(5,8,30,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const nc = document.createElement('canvas');
    nc.width = nc.height = 256;
    const n = nc.getContext('2d');
    const img = n.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (R() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 14;
    }
    n.putImageData(img, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'overlay';
    ctx.fillStyle = ctx.createPattern(nc, 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  window.paintWinterScene = paintWinterScene;
})();
