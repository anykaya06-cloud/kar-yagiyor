/* Kar Yağıyor — paylaşılan çizimler: kar topu, kardan adam, şapkalar.
   Hem canlı kar katmanı (snow-engine.js) hem de duvar kağıdı (scene.js) kullanır. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const easeOutBack = (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const pop = (deco, start, dur) => easeOutBack(clamp((deco - start) / (dur || 0.3), 0, 1));

  function ballGradient(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.05, x, y, r * 1.02);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#f5f9ff');
    g.addColorStop(0.8, '#d9e5f6');
    g.addColorStop(1, '#b4c7e3');
    return g;
  }

  const LUMPS = [
    [0.55, 0.3, 0.13], [0.35, 1.6, 0.1], [0.62, 2.7, 0.12],
    [0.22, 3.9, 0.08], [0.5, 5.0, 0.11], [0.75, 4.3, 0.07],
  ];

  /* Yüz fotoğraflı kar topu: fotoğraf topla birlikte döner, kenarları karla kaplı */
  function drawFaceBall(ctx, x, y, r, rot, face) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = ballGradient(ctx, x, y, r);
    ctx.fill();
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.drawImage(face, -r, -r, r * 2, r * 2);
    ctx.rotate(-(rot || 0));
    // kenarlarda kar, ortada net yüz
    const edge = ctx.createRadialGradient(0, 0, r * 0.62, 0, 0, r);
    edge.addColorStop(0, 'rgba(245,249,255,0)');
    edge.addColorStop(0.65, 'rgba(240,246,255,0.45)');
    edge.addColorStop(1, 'rgba(226,236,250,0.95)');
    ctx.fillStyle = edge;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    // ışık: sol üst parlama, sağ alt gölge
    const light = ctx.createRadialGradient(-r * 0.45, -r * 0.5, 0, 0, 0, r * 1.05);
    light.addColorStop(0, 'rgba(255,255,255,0.28)');
    light.addColorStop(0.55, 'rgba(255,255,255,0)');
    light.addColorStop(1, 'rgba(70,100,160,0.25)');
    ctx.fillStyle = light;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    // karlı kenar topakları (top ile birlikte döner)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.fillStyle = '#f4f8ff';
    const n = Math.max(10, Math.round(r * 0.9));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const s = r * (0.07 + 0.04 * Math.abs(Math.sin(i * 2.3)));
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.97, Math.sin(a) * r * 0.97, s, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = 'rgba(110,140,195,0.35)';
    ctx.lineWidth = Math.max(0.6, r * 0.03);
    ctx.stroke();
  }

  function drawSnowBall(ctx, x, y, r, rot, face) {
    if (r <= 0.3) return;
    if (face && r > 3) return drawFaceBall(ctx, x, y, r, rot, face);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = ballGradient(ctx, x, y, r);
    ctx.fill();
    if (rot !== undefined && r > 2.5) {
      ctx.clip();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(150,178,218,0.32)';
      for (const [d, a, s] of LUMPS) {
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d * r, Math.sin(a) * d * r, s * r, s * r * 0.62, a, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(0.7, r * 0.06);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0.4, 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 3.4, 4.0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = 'rgba(110,140,195,0.32)';
    ctx.lineWidth = Math.max(0.6, r * 0.03);
    ctx.stroke();
  }

  function coal(ctx, x, y, r) {
    if (r <= 0.2) return;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = '#1b1d24';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.3, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }

  function drawArm(ctx, side, M, mY, len, wave) {
    if (len <= 0) return;
    ctx.save();
    ctx.translate(side * M * 0.8, mY - M * 0.12);
    ctx.rotate(-side * wave);
    ctx.strokeStyle = '#5b391b';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lw = Math.max(1.4, M * 0.085);
    ctx.lineWidth = lw;
    const ex = side * M * 1.22 * len, ey = -M * 0.7 * len;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(ex * 0.5, ey * 0.3, ex, ey);
    ctx.stroke();
    if (len > 0.6) {
      ctx.lineWidth = lw * 0.62;
      ctx.beginPath();
      ctx.moveTo(ex * 0.62, ey * 0.5);
      ctx.lineTo(ex * 0.62 + side * M * 0.16, ey * 0.5 - M * 0.3);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + side * M * 0.22, ey - M * 0.02);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + side * M * 0.06, ey - M * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScarf(ctx, neckY, H, M, f, sc, time, wind, k) {
    if (k <= 0) return;
    const hw = H * 0.98 * k, th = H * 0.36;
    ctx.save();
    // atkının ucu (gövdenin önüne sarkan)
    const x0 = -f * hw * 0.42, y0 = neckY + th * 0.25;
    const L = M * 1.0 * k;
    const flutter = Math.sin(time * 2.6) * M * 0.05 + clamp(wind, -60, 60) * 0.004 * M;
    ctx.beginPath();
    ctx.moveTo(x0 - th * 0.42, y0);
    ctx.lineTo(x0 + th * 0.42, y0);
    ctx.quadraticCurveTo(x0 + th * 0.5 + flutter * 0.4, y0 + L * 0.5, x0 + th * 0.4 + flutter, y0 + L);
    ctx.lineTo(x0 - th * 0.48 + flutter * 1.15, y0 + L * 0.96);
    ctx.quadraticCurveTo(x0 - th * 0.5 + flutter * 0.4, y0 + L * 0.5, x0 - th * 0.42, y0);
    ctx.closePath();
    ctx.fillStyle = sc.c1;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = sc.c2;
    for (let yy = y0 + th * 0.5; yy < y0 + L; yy += th * 0.9) ctx.fillRect(x0 - th + flutter * 0.5, yy, th * 2.4, th * 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x0 + th * 0.12 + flutter * 0.5, y0, th * 0.5, L);
    ctx.restore();
    // püsküller
    ctx.strokeStyle = sc.c1;
    ctx.lineWidth = Math.max(0.8, th * 0.1);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const px = x0 - th * 0.4 + flutter + (i / 3) * th * 0.8;
      ctx.moveTo(px, y0 + L * 0.97);
      ctx.lineTo(px + flutter * 0.2, y0 + L + th * 0.35);
    }
    ctx.stroke();

    // boyun bandı
    ctx.beginPath();
    ctx.moveTo(-hw, neckY - th * 0.45);
    ctx.quadraticCurveTo(0, neckY - th * 0.05, hw, neckY - th * 0.45);
    ctx.lineTo(hw, neckY + th * 0.45);
    ctx.quadraticCurveTo(0, neckY + th * 0.95, -hw, neckY + th * 0.45);
    ctx.closePath();
    ctx.fillStyle = sc.c1;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = sc.c2;
    for (let xx = -hw - th; xx < hw + th; xx += th * 0.95) {
      ctx.beginPath();
      ctx.moveTo(xx, neckY - th);
      ctx.lineTo(xx + th * 0.3, neckY - th);
      ctx.lineTo(xx + th * 0.55, neckY + th);
      ctx.lineTo(xx + th * 0.25, neckY + th);
      ctx.closePath();
      ctx.fill();
    }
    const sh = ctx.createLinearGradient(0, neckY - th, 0, neckY + th);
    sh.addColorStop(0, 'rgba(255,255,255,0.18)');
    sh.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sh;
    ctx.fillRect(-hw - 2, neckY - th, hw * 2 + 4, th * 2);
    ctx.restore();
    // düğüm
    ctx.beginPath();
    ctx.ellipse(x0, y0 - th * 0.05, th * 0.42, th * 0.36, 0, 0, TAU);
    ctx.fillStyle = sc.c1;
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.fill();
    ctx.restore();
  }

  function fluffBall(ctx, x, y, r) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, 0, TAU);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r * 1.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#d7e1ef');
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
  }

  /* (x, y): şapkanın oturduğu taban merkezi; R: kafa yarıçapı */
  function drawHat(ctx, hat, x, y, R, rot, face) {
    if (!hat) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    if (hat.type === 'top') {
      const w0 = R * 0.56, w1 = R * 0.62, h = R * 1.02;
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 0.98, R * 0.18, 0, 0, TAU);
      ctx.fillStyle = '#15161c';
      ctx.fill();
      const g = ctx.createLinearGradient(-w1, 0, w1, 0);
      g.addColorStop(0, '#2c2f3b');
      g.addColorStop(0.45, '#121319');
      g.addColorStop(1, '#2a2d39');
      ctx.beginPath();
      ctx.moveTo(-w0, -R * 0.02);
      ctx.lineTo(-w1, -h);
      ctx.lineTo(w1, -h);
      ctx.lineTo(w0, -R * 0.02);
      ctx.ellipse(0, -R * 0.02, w0, R * 0.1, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -h, w1, R * 0.12, 0, 0, TAU);
      ctx.fillStyle = '#343846';
      ctx.fill();
      // bant
      ctx.beginPath();
      ctx.moveTo(-w0 - R * 0.012, -R * 0.08);
      ctx.lineTo(-w0 - R * 0.022, -R * 0.3);
      ctx.lineTo(w0 + R * 0.022, -R * 0.3);
      ctx.lineTo(w0 + R * 0.012, -R * 0.08);
      ctx.closePath();
      ctx.fillStyle = hat.band || '#c7232f';
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(-w0 * 0.55, -h, w0 * 0.18, h - R * 0.32);
      // çobanpüskülü
      const hx = w0 * 0.5, hy = -R * 0.2;
      ctx.fillStyle = '#2d8a3e';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(hx + s * R * 0.13, hy - R * 0.05, R * 0.15, R * 0.07, s * 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#e3262f';
      for (const [bx, by] of [[0, 0], [0.07, -0.06], [-0.06, -0.07]]) {
        ctx.beginPath();
        ctx.arc(hx + bx * R, hy + by * R, R * 0.055, 0, TAU);
        ctx.fill();
      }
    } else if (hat.type === 'beanie') {
      ctx.beginPath();
      ctx.moveTo(-R * 0.9, R * 0.04);
      ctx.bezierCurveTo(-R * 0.95, -R * 1.08, R * 0.95, -R * 1.08, R * 0.9, R * 0.04);
      ctx.closePath();
      const g = ctx.createLinearGradient(-R, 0, R, 0);
      g.addColorStop(0, hat.c1);
      g.addColorStop(0.5, hat.c1);
      g.addColorStop(1, 'rgba(0,0,0,0.25)');
      ctx.fillStyle = hat.c1;
      ctx.fill();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,0.13)';
      ctx.lineWidth = Math.max(0.6, R * 0.04);
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * R * 0.2, R * 0.1);
        ctx.quadraticCurveTo(i * R * 0.16, -R * 0.5, 0, -R * 0.85);
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.roundRect(-R * 0.98, -R * 0.14, R * 1.96, R * 0.34, R * 0.15);
      ctx.fillStyle = hat.c2;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = Math.max(0.6, R * 0.035);
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(i * R * 0.11, -R * 0.1);
        ctx.lineTo(i * R * 0.11, R * 0.16);
        ctx.stroke();
      }
      fluffBall(ctx, 0, -R * 0.86, R * 0.27);
    } else {
      // Noel şapkası
      const f = face || 1;
      ctx.scale(-f, 1);
      const g = ctx.createLinearGradient(-R, -R, R, 0);
      g.addColorStop(0, '#e2343e');
      g.addColorStop(1, '#a4141d');
      ctx.beginPath();
      ctx.moveTo(-R * 0.86, 0);
      ctx.quadraticCurveTo(-R * 0.62, -R * 1.25, R * 0.22, -R * 1.22);
      ctx.quadraticCurveTo(R * 0.8, -R * 1.12, R * 1.08, -R * 0.42);
      ctx.quadraticCurveTo(R * 0.62, -R * 0.82, R * 0.32, -R * 0.74);
      ctx.quadraticCurveTo(R * 0.78, -R * 0.42, R * 0.86, 0);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath();
        ctx.arc(-R * 0.9 + (i / 8) * R * 1.8, -R * 0.02 + Math.sin(i * 1.7) * R * 0.03, R * 0.17, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(160,180,215,0.35)';
      ctx.fillRect(-R * 0.9, R * 0.04, R * 1.8, R * 0.1);
      fluffBall(ctx, R * 1.08, -R * 0.42, R * 0.22);
    }
    ctx.restore();
  }

  /* o: { x, y(zemin), baseR, midR, headR, face(bakış yönü ±1), hasMid, hasHead, deco, blink, wave, sway,
          melt, bump, hat, scarf, time, wind, photo(isteğe bağlı yüz fotoğrafı) } */
  function drawSnowman(ctx, o) {
    const B = o.baseR, M = o.midR, H = o.headR, f = o.face || 1;
    const deco = o.deco === undefined ? Infinity : o.deco;
    const time = o.time || 0;
    const bY = -B * 0.86;
    const mY = bY - (B + M) * 0.8;
    const hY = mY - (M + H) * 0.82;

    ctx.save();
    ctx.translate(o.x, o.y);
    let sx = 1, sy = 1, alpha = 1;
    if (o.melt) {
      sy = 1 - 0.78 * o.melt;
      sx = 1 + 0.3 * o.melt;
      alpha = clamp(1 - (o.melt - 0.6) / 0.4, 0, 1);
    }
    if (o.bump) {
      sy *= 1 - 0.07 * o.bump;
      sx *= 1 + 0.05 * o.bump;
    }
    ctx.globalAlpha *= alpha;
    ctx.scale(sx, sy);
    ctx.rotate(o.sway || 0);

    // zemin gölgesi
    ctx.beginPath();
    ctx.ellipse(0, 0, B * 1.3, B * 0.17, 0, 0, TAU);
    ctx.fillStyle = 'rgba(30,45,95,0.22)';
    ctx.fill();

    const decoOn = o.hasMid && o.hasHead;
    if (decoOn) {
      drawArm(ctx, -1, M, mY, clamp((deco - 2.5) / 0.35, 0, 1), 0);
      drawArm(ctx, 1, M, mY, clamp((deco - 2.8) / 0.35, 0, 1), o.wave || 0);
    }

    drawSnowBall(ctx, 0, bY, B);
    if (o.hasMid) {
      ctx.beginPath();
      ctx.ellipse(0, mY + M * 0.9, M * 0.85, M * 0.2, 0, 0, TAU);
      ctx.fillStyle = 'rgba(110,140,190,0.25)';
      ctx.fill();
      drawSnowBall(ctx, 0, mY, M);
    }
    if (o.hasHead) {
      ctx.beginPath();
      ctx.ellipse(0, hY + H * 0.9, H * 0.85, H * 0.2, 0, 0, TAU);
      ctx.fillStyle = 'rgba(110,140,190,0.25)';
      ctx.fill();
      drawSnowBall(ctx, 0, hY, H, o.photo ? 0 : undefined, o.photo);
    }

    if (decoOn) {
      // düğmeler
      for (let i = 0; i < 3; i++) {
        const k = pop(deco, 1.9 + i * 0.15);
        coal(ctx, f * M * 0.07, mY - M * 0.42 + i * M * 0.4, M * 0.085 * k);
      }
      // atkı
      const sk = pop(deco, 3.2, 0.4);
      if (o.scarf) drawScarf(ctx, hY + H * 0.86, H, M, f, o.scarf, time, o.wind || 0, sk);

      // yüz (fotoğraflı kafada kömür göz/havuç burun yok)
      const ox = f * H * 0.13;
      const noFeatures = !!o.photo;
      // yanaklar
      const ck = noFeatures ? 0 : pop(deco, 1.0);
      if (ck > 0) {
        ctx.fillStyle = 'rgba(255,128,150,0.28)';
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(ox + s * H * 0.5, hY + H * 0.14, H * 0.16 * ck, H * 0.1 * ck, 0, 0, TAU);
          ctx.fill();
        }
      }
      const ek = noFeatures ? 0 : pop(deco, 0.2);
      const blink = o.blink === undefined ? 1 : o.blink;
      for (const s of [-1, 1]) {
        const ex = ox + s * H * 0.31, ey = hY - H * 0.16, er = H * 0.105 * ek;
        if (er <= 0.1) continue;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, Math.max(0.12, blink));
        coal(ctx, 0, 0, er);
        ctx.restore();
      }
      // havuç burun
      const nk = noFeatures ? 0 : pop(deco, 0.7);
      if (nk > 0) {
        const nx = ox + f * H * 0.02, ny = hY + H * 0.02;
        const tipX = ox + f * H * 0.95 * nk, tipY = hY + H * 0.13;
        const g = ctx.createLinearGradient(nx, ny - H * 0.1, nx, ny + H * 0.1);
        g.addColorStop(0, '#ffa23a');
        g.addColorStop(1, '#e0560b');
        ctx.beginPath();
        ctx.moveTo(nx, ny - H * 0.1);
        ctx.quadraticCurveTo((nx + tipX) / 2, ny - H * 0.04, tipX, tipY);
        ctx.quadraticCurveTo((nx + tipX) / 2, ny + H * 0.1, nx, ny + H * 0.1);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,60,10,0.5)';
        ctx.lineWidth = Math.max(0.5, H * 0.025);
        ctx.beginPath();
        for (const t of [0.3, 0.55]) {
          const lx = nx + (tipX - nx) * t;
          ctx.moveTo(lx, ny - H * 0.06 * (1 - t));
          ctx.lineTo(lx + f * H * 0.03, ny + H * 0.05 * (1 - t) + H * 0.02);
        }
        ctx.stroke();
      }
      // gülümseme
      for (let i = 0; i < 5 && !noFeatures; i++) {
        const k = pop(deco, 1.1 + i * 0.12);
        const a = Math.PI * (0.2 + 0.6 * (i / 4));
        coal(ctx, ox + Math.cos(a) * H * 0.44, hY + H * 0.12 + Math.sin(a) * H * 0.3, H * 0.055 * k);
      }
      // şapka
      if (o.hat) drawHat(ctx, o.hat, f * H * 0.04, hY - H * 0.78, H, -0.14 * f, f);
    }

    // ayak dibindeki kar yığını
    const dg = ctx.createLinearGradient(0, -B * 0.3, 0, B * 0.05);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(1, '#cddcf1');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(-B * 1.3, 0);
    ctx.quadraticCurveTo(-B * 0.9, -B * 0.32, -B * 0.35, -B * 0.16);
    ctx.quadraticCurveTo(0, -B * 0.3, B * 0.4, -B * 0.14);
    ctx.quadraticCurveTo(B * 0.95, -B * 0.3, B * 1.3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  window.SnowArt = { drawSnowBall, drawSnowman, drawHat, ballGradient, pop, easeOutBack };
})();
