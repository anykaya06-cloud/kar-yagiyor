/* Yüz kırpma penceresi: fotoğraftaki yüzü daireye oturtur, 512x512 yuvarlak PNG üretir. */
(function () {
  'use strict';
  const SIZE = 340, C = SIZE / 2, RAD = 140, OUT = 512;
  const stage = document.getElementById('stage');
  const sctx = stage.getContext('2d');
  const prev = document.getElementById('preview');
  const pctx = prev.getContext('2d');
  const wrap = document.getElementById('wrap');
  const empty = document.getElementById('empty');
  const zoomEl = document.getElementById('zoom');
  const rotEl = document.getElementById('rot');
  const saveBtn = document.getElementById('save');
  const fileEl = document.getElementById('file');
  const dpr = window.devicePixelRatio || 1;
  const api = window.snowAPI || null;

  for (const cv of [stage, prev]) {
    const w = cv.width, h = cv.height;
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    cv.width = w * dpr;
    cv.height = h * dpr;
  }

  let img = null;
  let minScale = 1, maxScale = 4;
  const st = { scale: 1, x: C, y: C, angle: 0 };
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = faceCanvas.height = OUT;

  function loadFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      img = im;
      const m = Math.min(im.naturalWidth, im.naturalHeight);
      minScale = (RAD * 2) / m * 0.6;
      maxScale = (RAD * 2) / m * 8;
      st.scale = (RAD * 2) / m; // kısa kenar daireyi doldursun
      st.x = C; st.y = C; st.angle = 0;
      zoomEl.disabled = rotEl.disabled = saveBtn.disabled = false;
      rotEl.value = 0;
      syncZoom();
      empty.style.display = 'none';
      render();
    };
    im.src = url;
  }

  const toSlider = (s) => Math.round((Math.log(s / minScale) / Math.log(maxScale / minScale)) * 1000);
  const fromSlider = (v) => minScale * Math.pow(maxScale / minScale, v / 1000);
  function syncZoom() { zoomEl.value = toSlider(st.scale); }

  function drawPhoto(g, cx, cy, k) {
    g.save();
    g.translate(cx, cy);
    g.scale(k, k);
    g.translate(st.x - C, st.y - C);
    g.rotate((st.angle * Math.PI) / 180);
    const w = img.naturalWidth * st.scale, h = img.naturalHeight * st.scale;
    g.drawImage(img, -w / 2, -h / 2, w, h);
    g.restore();
  }

  function buildFace() {
    const g = faceCanvas.getContext('2d');
    g.clearRect(0, 0, OUT, OUT);
    g.save();
    g.beginPath();
    g.arc(OUT / 2, OUT / 2, OUT / 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#f2f6ff';
    g.fillRect(0, 0, OUT, OUT);
    drawPhoto(g, OUT / 2, OUT / 2, OUT / 2 / RAD);
    g.restore();
  }

  function render() {
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, SIZE, SIZE);
    if (!img) return;
    drawPhoto(sctx, C, C, 1);
    // dairenin dışını karart
    sctx.save();
    sctx.fillStyle = 'rgba(6,10,30,0.62)';
    sctx.beginPath();
    sctx.rect(0, 0, SIZE, SIZE);
    sctx.arc(C, C, RAD, 0, Math.PI * 2, true);
    sctx.fill('evenodd');
    sctx.restore();
    sctx.strokeStyle = 'rgba(255,255,255,0.9)';
    sctx.lineWidth = 2;
    sctx.setLineDash([6, 5]);
    sctx.beginPath();
    sctx.arc(C, C, RAD, 0, Math.PI * 2);
    sctx.stroke();
    sctx.setLineDash([]);
    // şapka ve atkı payı için ince kılavuz çizgiler
    sctx.strokeStyle = 'rgba(255,211,110,0.55)';
    sctx.lineWidth = 1;
    for (const yy of [C - RAD * 0.62, C + RAD * 0.7]) {
      const half = Math.sqrt(RAD * RAD - (yy - C) * (yy - C));
      sctx.beginPath();
      sctx.moveTo(C - half, yy);
      sctx.lineTo(C + half, yy);
      sctx.stroke();
    }
    buildFace();
    renderPreview();
  }

  function renderPreview() {
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    pctx.clearRect(0, 0, 230, 200);
    if (!window.SnowArt) return;
    // kafa büyük görünsün diye ölçekli, sadece üst gövde
    pctx.save();
    pctx.translate(115, 292);
    pctx.scale(1.3, 1.3);
    window.SnowArt.drawSnowman(pctx, {
      // uygulamadaki gibi: fotoğraflı kafa gövdenin 0.68'i
      x: 0, y: 0, baseR: 46, midR: 34, headR: img ? 31 : 25, face: 1, hasMid: true, hasHead: true,
      hat: { type: 'top', band: '#c7232f' }, scarf: { c1: '#d8263a', c2: '#ffffff' },
      photo: img ? faceCanvas : null,
    });
    pctx.restore();
  }

  // sürükleme
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (!img) return;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('dragging');
    drag = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag) return;
    st.x = drag.sx + (e.clientX - drag.x);
    st.y = drag.sy + (e.clientY - drag.y);
    render();
  });
  const endDrag = () => { drag = null; stage.classList.remove('dragging'); };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  function zoomTo(ns, ax, ay) {
    ns = Math.min(maxScale, Math.max(minScale, ns));
    const k = ns / st.scale;
    // imlecin altındaki nokta yerinde kalsın
    st.x = ax + (st.x - ax) * k;
    st.y = ay + (st.y - ay) * k;
    st.scale = ns;
    syncZoom();
    render();
  }
  stage.addEventListener('wheel', (e) => {
    if (!img) return;
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    zoomTo(st.scale * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  zoomEl.addEventListener('input', () => zoomTo(fromSlider(+zoomEl.value), C, C));
  rotEl.addEventListener('input', () => { st.angle = +rotEl.value; render(); });

  // dosya seçimi / sürükle-bırak
  empty.addEventListener('click', () => fileEl.click());
  document.getElementById('pick').addEventListener('click', () => fileEl.click());
  fileEl.addEventListener('change', () => { loadFile(fileEl.files[0]); fileEl.value = ''; });
  for (const ev of ['dragenter', 'dragover']) {
    document.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.add('drop'); });
  }
  for (const ev of ['dragleave', 'drop']) {
    document.addEventListener(ev, (e) => { e.preventDefault(); wrap.classList.remove('drop'); });
  }
  document.addEventListener('drop', (e) => loadFile(e.dataTransfer.files[0]));

  document.getElementById('cancel').addEventListener('click', () => { if (api) api.cancelFace(); else window.close(); });
  saveBtn.addEventListener('click', () => {
    if (!img) return;
    buildFace();
    const data = faceCanvas.toDataURL('image/png');
    if (api) api.saveFace(data);
    else window.dispatchEvent(new CustomEvent('face-saved', { detail: data }));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.getElementById('cancel').click();
    if (e.key === 'Enter' && !saveBtn.disabled) saveBtn.click();
  });

  renderPreview();
  window.__cropper = { st, render, loadFile, faceCanvas };
})();
