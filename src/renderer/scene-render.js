window.renderWallpaper = function (W, H) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  window.paintWinterScene(c.getContext('2d'), W, H, Math.floor(Math.random() * 1e9));
  return c.toDataURL('image/jpeg', 0.94);
};
