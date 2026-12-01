# ❄ Kar Yağıyor

Masaüstüne kış getiren küçük uygulama. **Windows** ve **macOS**'ta çalışır, tamamen ücretsizdir.

![Kış duvar kağıdı](docs/kis-duvar-kagidi.jpg)

![Kendi kendine yapılan kardan adamlar ve kar küreme aracı](docs/kardan-adam-ve-arac.jpg)

- Ekranın her yerine kar yağar (yakın/uzak katmanlar, dönen kar kristalleri, rüzgar)
- Kar **pencerelerin üst kenarında birikir**; pencereyi sürükleyince kar dökülür
- **Görev çubuğunun / Dock'un üstünde** kar birikir
- Kar topları kendi kendine **yuvarlanıp büyür, üst üste binip kardan adam olur** — sonra gözler, havuç burun, atkı, kollar ve gökten düşen şapka gelir; kardan adam göz kırpar, el sallar
- **Kardan adama kendi yüzünü koy:** menüden *Kardan adam yüzü → Fotoğraftan yüz seç…* → fotoğrafı seç, yüzü daireye oturt.
  Kafa o yüzle yuvarlana yuvarlana gelir ve gövdenin üstüne dik oturur. Fotoğraf sadece senin bilgisayarında kalır.
- Kar birikince sarı **kar küreme aracı** gelip karı iter
- Pencere üstünde biriken kardan arada bir kar topu yuvarlanıp aşağı düşer
- Fare imleci kar tanelerini iter
- İsteğe bağlı **kış duvar kağıdı**: yıldızlı gece, hilal, ışıl ışıl çam ağacı, hediyeler, kardan adamlar
- Tam ekran (oyun/film) açılınca kendini gizler
- Tıklamaları engellemez; tüm pencereler normal kullanılır

Ayarlar: Windows'ta sağ alttaki **sistem tepsisinde**, Mac'te **menü çubuğunda** kar tanesi simgesi.
Kısayol: **Ctrl+Alt+S** (Mac: **⌘+⌥+S**) karı gizler/gösterir.

---

## Windows'a kurulum

Hazır kurulum dosyası: `dist\KarYagiyor-Kurulum-1.1.0.exe` → çift tıkla, kur.

> Uygulama imzalı olmadığı için Windows "Bilgisayarınız korundu" diyebilir:
> **Ek bilgi → Yine de çalıştır**.

Kendin derlemek istersen (Node.js 18+ gerekir):

```powershell
npm install
npm run dist:win
```

## Mac'e kurulum

**En kolayı:** depoyu indir (Code → Download ZIP), aç, Terminal'e `bash ` yazıp `mac-kur.command` dosyasını
sürükle ve Enter'a bas. Uygulama Mac'inde oluşturulup Uygulamalar klasörüne kurulur.
Ayrıntılar: [MAC-KURULUM.txt](MAC-KURULUM.txt)

Ya da .dmg kurulum dosyası üret — bunu **bir Mac üzerinde** (veya GitHub'da Actions → "Mac derlemesi" ile bulutta) yapabilirsin:

```bash
# Node.js yoksa: https://nodejs.org adresinden LTS sürümünü kur
npm install
npm run dist:mac
```

`dist/KarYagiyor-1.1.0-mac.dmg` oluşur → aç, uygulamayı **Uygulamalar** klasörüne sürükle.

İlk açılışta imzasız uygulama uyarısı çıkarsa: uygulamaya **sağ tık → Aç → Aç**.
"Hasarlı" derse Terminal'de bir kez şunu çalıştır:

```bash
xattr -cr "/Applications/Kar Yagiyor.app"
```

Mac notları:
- Kış duvar kağıdını uygularken macOS "System Events'i denetleme" izni sorar → **İzin Ver**.
- Kar varsayılan olarak ekranın alt kenarında birikir. Dock'un üstünde birikmesi için menüden
  **Kar zemini → Dock'un üstü** seç ve Dock genişliğini ayarla.

## Geliştirme

```powershell
npm start                          # uygulamayı çalıştır
node dev/server.js                 # tarayıcıda önizleme: http://localhost:5178/dev/preview.html
```

Dosyalar:

| Dosya | Görev |
|---|---|
| `src/main.js` | Ekran başına şeffaf katman, tepsi menüsü, kısayol, fare takibi |
| `src/window-watcher.js` | Açık pencerelerin konumu (Windows: Win32 API, Mac: CoreGraphics) |
| `src/renderer/snow-engine.js` | Kar, birikme, kar küreme aracı, kardan adam yapımı |
| `src/renderer/snow-art.js` | Kardan adam, şapkalar, kar topu çizimleri |
| `src/renderer/scene.js` | Kış duvar kağıdı ressamı |
| `src/renderer/face-cropper.*` | Kardan adam yüzü için fotoğraf kırpma penceresi |
| `src/wallpaper.js` | Duvar kağıdını uygula / geri yükle |
| `scripts/make-icons.js` | Simgeleri üretir |

Ayarlar `%APPDATA%\Kar Yagiyor\ayarlar.json` (Mac: `~/Library/Application Support/Kar Yagiyor/`) içinde saklanır.
