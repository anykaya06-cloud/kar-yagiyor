// Pencere takipçisini tek başına dener: ilk pencere listesini yazdırır.
// Kullanım: node dev/watcher-smoke.js
const { WindowWatcher } = require('../src/window-watcher');

const w = new WindowWatcher();
w.on('log', (s) => process.stderr.write('[log] ' + s));
w.on('windows', (list) => {
  console.log('PENCERE LISTESI OK:', list.length, 'pencere', JSON.stringify(list.slice(0, 5)));
  w.stop();
  process.exit(0);
});
w.start();
setTimeout(() => {
  console.log('PENCERE LISTESI ALINAMADI (zaman aşımı)');
  w.stop();
  process.exit(1);
}, 30000);
