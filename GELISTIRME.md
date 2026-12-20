# AdımRitim · GPS ve koşu fotoğrafı güncellemesi

Bu ZIP, [Ad-m](https://github.com/ugurr123-ctrl/Ad-m) kaynak klasörünün içine açılır.
Referans commit: c705928d283518560feeeb0ee9e382d724a47a50.
ZIP yalnızca eklenen/değişen dosyaları taşır; repodaki görselleri ve diğer dosyaları silme.

## Kullanım
- Ana ekran → **GPS antrenmanı** → **Koşu** → **Başlat**. Rota gerçek GPS ölçümlerinden çizilir.
- GPS yoksa sayaç çalışır, mesafe/tempo uydurulmaz. Antrenmanda adım sayısı üretilmez.
- **Bitir & Kaydet** → **Koşu fotoğrafı oluştur**. Kamera/galeri seçilebilir; 1080 × 1920 PNG'ye mesafe, süre ve tempo basılır. Fotoğraf ve GPS koordinatları PNG'ye konum meta verisi olarak gömülmez; paylaşım işlemi kullanıcıdan başlatılır.
- Rota varsayılan olarak yerel çizilir. **Sokak haritasını yükle** seçilirse alanı gösteren OpenStreetMap karo istekleri gider; varsayılan olarak kapalıdır.
- İsteğe bağlı girilen ağırlık, süre ve aktivite türünden yaklaşık **aktif kalori** hesaplanır. Sonuç tıbbi ölçüm değildir, MET tabanlı tahmindir.
- Web prototipi gerçek Apple Sağlık kaynağı gibi rastgele sağlık değerleri üretmez. Dosya içe aktarma ve manuel giriş ayrı kalır. Sosyal özellikler bir canlı sunucuya bağlı değildir.

## Kontrol 
Node 24: `npm ci`, `npm run lint`, `npm test`, `npm run build`.
7 birim testi; 320 ve 390 px Chromium senaryoları, GPS izni reddi, duraklatma, manuel antrenman, kalori ve yeniden açma regresyonları bu pakete dahildir. Tarayıcı GPS girdileri testte simüle edilir; fiziksel iPhone kamera/konum, arka plan GPS ve native HealthKit doğrulanmadı. Web’de rota için ekranı açık tut.

[2024 Adult Compendium: Running](https://pacompendium.com/running/) · [MDN: Geolocation.watchPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/watchPosition)

## İkinci kontrol
- Antrenman penceresinden çıkış süreyi duraklatır; dönüşte kaldığı yerden devam edilebilir.
- Manuel kayıt sonrası özet ve fotoğraf seçeneği aynı ekranda açılır.
- Ölçülmeyen mesafe/tempo hikâyede sıfır gibi gösterilmez; hatalı veri yedekleri içe aktarılmadan reddedilir.
