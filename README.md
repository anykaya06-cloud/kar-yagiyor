# ❄ Kar Yağıyor

Masaüstüne kış getiren küçük uygulama. **Windows** ve **macOS**'ta çalışır, tamamen ücretsizdir.

- Ekranın her yerine kar yağar (yakın/uzak katmanlar, dönen kar kristalleri, rüzgar)
- Kar **pencerelerin üst kenarında birikir**; pencereyi sürükleyince kar dökülür
- **Görev çubuğunun / Dock'un üstünde** kar birikir
- Kar topları kendi kendine **yuvarlanıp büyür, üst üste binip kardan adam olur** — sonra gözler, havuç burun, atkı, kollar ve gökten düşen şapka gelir; kardan adam göz kırpar, el sallar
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

Hazır kurulum dosyası: `dist\KarYagiyor-Kurulum-1.0.0.exe` → çift tıkla, kur.

> Uygulama imzalı olmadığı için Windows "Bilgisayarınız korundu" diyebilir:
> **Ek bilgi → Yine de çalıştır**.

Kendin derlemek istersen (Node.js 18+ gerekir):

```powershell
npm install
npm run dist:win
```

## Mac'e kurulum

Mac kurulum dosyası (.dmg) **bir Mac üzerinde** üretilir. Mac'te Terminal'i aç, proje klasörüne gel:

```bash
# Node.js yoksa: https://nodejs.org adresinden LTS sürümünü kur
npm install
npm run dist:mac
```

`dist/KarYagiyor-1.0.0-mac.dmg` oluşur → aç, uygulamayı **Uygulamalar** klasörüne sürükle.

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
| `src/wallpaper.js` | Duvar kağıdını uygula / geri yükle |
| `scripts/make-icons.js` | Simgeleri üretir |

Ayarlar `%APPDATA%\Kar Yagiyor\ayarlar.json` (Mac: `~/Library/Application Support/Kar Yagiyor/`) içinde saklanır.
