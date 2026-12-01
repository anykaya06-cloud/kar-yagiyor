#!/bin/bash
# Kar Yağıyor — Mac kurulum betiği
# Kullanım: Terminal'e "bash " yaz (sonunda boşluk), bu dosyayı Terminal'e sürükle, Enter'a bas.

cd "$(dirname "$0")" || exit 1
echo ""
echo "❄  Kar Yağıyor Mac'e kuruluyor..."
echo ""

if ! command -v npm >/dev/null 2>&1; then
  echo "⚠️  Önce Node.js kurulmalı."
  echo "   Açılan sayfadan 'LTS' sürümünü (macOS Installer .pkg) indirip kur,"
  echo "   sonra bu komutu tekrar çalıştır."
  open "https://nodejs.org/en/download"
  exit 1
fi

echo "1/3  Gerekli paketler indiriliyor (birkaç dakika sürebilir)..."
npm install --no-audit --no-fund || { echo "❌ Paketler indirilemedi. İnternet bağlantısını kontrol et."; exit 1; }

echo "2/3  Uygulama oluşturuluyor..."
npm run app:mac || { echo "❌ Uygulama oluşturulamadı."; exit 1; }

APP=$(find dist -maxdepth 2 -name "Kar Yagiyor.app" -type d | head -1)
if [ -z "$APP" ]; then
  echo "❌ Oluşturulan uygulama bulunamadı."
  exit 1
fi

echo "3/3  Uygulamalar klasörüne kopyalanıyor..."
pkill -f "Kar Yagiyor.app" 2>/dev/null
rm -rf "/Applications/Kar Yagiyor.app"
cp -R "$APP" /Applications/ || { echo "❌ Uygulamalar klasörüne kopyalanamadı."; exit 1; }
xattr -cr "/Applications/Kar Yagiyor.app" 2>/dev/null
codesign --force --deep --sign - "/Applications/Kar Yagiyor.app" >/dev/null 2>&1

open "/Applications/Kar Yagiyor.app"
echo ""
echo "✅ Bitti! Kar yağmaya başladı."
echo "   Ayarlar: sağ üstteki menü çubuğunda kar tanesi simgesi."
echo "   Gizle/göster: Cmd + Option + S"
echo "   Uygulama artık Uygulamalar klasöründe; bu klasörü silebilirsin."
echo ""
