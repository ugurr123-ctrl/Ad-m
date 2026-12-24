# StepStamp — Release hazırlığı

Bu belge dağıtım kaydı veya hazır ürün beyanı değildir.

## Yayın kapıları

- [ ] Keyubu hedef sunucu ve yetkili SSH/panel erişimi doğrulanmış.
- [ ] StepStamp için ayrı HTTPS origin, geçerli TLS, mevcut sunucu servisleriyle port/volüm çakışması yok.
- [ ] Docker sağlık kontrolü, yedek/geri dönüş, iki ayrı *sentetik* kullanıcıyla gerçek HTTPS davet, kabul, paylaşım ve iptal testi; hiçbir gerçek sağlık/konum kaydı test ortamına aktarılmaz.
- [ ] Native iPhone uygulaması aynı doğrulanmış HTTPS origin'e güvenli oturum köprüsü ile bağlanıyor. Yapılandırılmadığında arkadaşlık kapalı kalır; geniş CORS veya HTTP istisnası kullanma.
- [ ] İki fiziksel iPhone'da kayıt/giriş, davet, kabul, hesap silme, ayrı adım/konum izinleri, süre dolumu, kapatma ve yeniden açma doğrulanmış.
- [ ] Gerçek iPhone adım okuma; izin verilmemesi/geri alınması, gece yarısı, arka plandan dönüş, yetersiz veri veya sensör yokluğu. Gösterilen adımın kaynağı belli; ölçülemeyen yerde örnek veri yok.
- [ ] Apple Developer App ID HealthKit capability, yeniden oluşturulmuş dağıtım profili ve imzalı IPA entitlement doğrulandı; gerçek iPhone’da izin ekranı, kısmi izin, erişim iptali, hiç veri bulunmaması ve Apple Watch kaynakları test edildi.
- [ ] GPS yalnız kullanıcı başlattığında; izin reddi temiz işlenir, ölçüm yoksa değer uydurulmaz.
- [ ] Kamera/galeri, koşu kartı kaydetme ve sistem paylaşım ekranı gerçek iPhone'da doğrulanmış; kartta istemsiz konum EXIF bilgisi yok.
- [ ] Üçüncü taraf referans görselleri yayın paketine girmez, yazı tipleri yerel ve OFL lisansları paketlenir.
- [ ] App Store uygulama kaydı, seçili ikon, imzalama, ücretsiz/ücretli strateji ve ücretli derleme bütçesi onaylanmış.
- [ ] Gizlilik metni ve App Store beyanları gerçek yapılandırmaya uygun. Arkadaşlık aktifken veri toplanmıyor beyanı **yapılmamalı**.
- [ ] Sosyal özellik için hesap silme ve engelleme/şikâyet ihtiyacı, destek ve hesap kurtarma süreci üretimden önce test edilir.

## Gizlilik beyanına temel olacak teknik envanter

- Kullanıcının cihaz adımı, Apple HealthKit ölçümleri ve antrenman verileri yerel özelliklerden gelir; sosyal sunucuya otomatik senkronizasyon gönderilmez.
- Arkadaşlık isteğe bağlı hesap, davet ve kabul gerektirir. Hesap kimlikleri, görünen ad, güvenli parola türevi ve oturum bilgileri sunucuda tutulur.
- Onaylı bir arkadaşa sadece kullanıcı başlatınca günlük toplam adım veya yaklaşık konum ayrı ayrı gönderilir. Tam GPS izi, Apple HealthKit ölçümleri ve fotoğraf sosyal özellik kapsamında paylaşılmaz.
- Adım gönderisinin süresi en fazla 24 saat, yaklaşık konumun süresi 15 dakika. Her biri ayrı kaldırılabilir; arkadaşlık kaldırılması ilgili paylaşımları kapatır. Alıcı daha önce gördüğünü kaydedebilir.
- İsteğe bağlı harita seçimi OpenStreetMap karo servisine bağlanır; açık kapalı durumunu kontrol et. Harita isteği IP ve karo alanını karşı servise gösterebilir. Varsayılan yerel rota ağ gerektirmez.
- HealthKit ölçümleri sadece süreç belleğindedir; dosya içe aktarımı kaldırıldı. Profil ve fotoğraf kartı yerelde; kullanıcının manuel dışa aktarma veya sistem paylaşım işlemlerini açıklayın.
- Lokal yazı tipleri üçüncü taraf yazı tipi ağ isteklerini kaldırır. Uygulama içine reklam/analitik SDK eklenirse güncel veri beyanı yeni sürümden önce tekrar denetlenir.

Saklama süreleri, yedek hedefleri, gerçek sunucu sağlayıcısı, kişisel veri sorumlusu/destek adresi ve resmi silme süreci yayına alınacak nihai gizlilik politikasında doğrulanmalıdır. Yukarıdaki liste bir gizlilik politikası değildir.

Native privacy manifest hazırlanırken sosyal özelliğin etkin olduğu üretim hedefi temel alınmıştır: görünen ad, kullanıcı ID/hesap tanımlayıcısı, uygulama içi arkadaşlık grafiği, açık onaylı fitness adım toplamı ve yaklaşık konum; uygulama işlevi için, reklam takibi yok. Gerçek imzalı arşivde Xcode privacy report üzerinden gerekli-neden API ve bütün SDK manifestlerini ayrıca doğrulayın. Sunucuda IP ve kullanıcı adı güvenlik sınırları için kısa ömürlü bellek/hash kayıtlarında kullanılır; ters vekil erişim günlüklerini ve nihai beyanı dağıtımdan önce inceleyin.

Apple teknik referans: https://developer.apple.com/documentation/bundleresources/describing-data-use-in-privacy-manifests

## Hikâye paylaşımı
- [ ] Kamera, galeri seçimi, izin reddi ve paylaşım iptali fiziksel iPhone'da test edildi.
- [ ] 9:16 PNG'de ölçümler doğru, eksikler boş; GPS koordinatı/EXIF ve HealthKit ölçümleri sosyal ihraca dahil değil. Rota ve konum bilgileri paylaşım görseline eklenmez.
- [ ] Instagram Hikâye'ye kaydedilen görsel fiziksel iPhone'da doğru boyut/kırpılmayla açılıyor. Uygulama doğrudan paylaşım veya otomatik yayın yapmaz.

## Native özellikler ve son dağıtım kapıları
- [x] StoreKit 2 ürün kimlikleri, doğrulanmış abonelik hakları, satın alma/geri yükleme, gerçek mağaza fiyatı ve bekleyen/iptal edilen işlem durumları kaynak kodunda hazır. Premium yalnız doğrulanmış hakla açılır.
- [x] App Store Connect'te aylık ve yıllık ürün kimlikleri, ABD baz fiyatları $2.99/$19.99, Apple yerel fiyat matrisi, 174 bölge ve iki ürün için 7 günlük ücretsiz giriş teklifi yapılandırıldı. Taslaklar henüz incelemeye gönderilmedi.
- [x] Tanıtım sonrası Premium ekranı, ücret bilgileri, yalnızca StoreKit doğruladığı uygun 7 günlük deneme, abonelik geri yükleme ve ücretsiz devam seçeneği kaynak kodunda hazır.
- [ ] Ürünlerin aynı hizmet seviyesinde olduğu doğrulanır; gerçek satın alma, deneme bitişi, iptal, süre sonu ve geri yükleme fiziksel iPhone sandbox ortamında test edilir. Ürün ekran görüntüleri ve diğer inceleme bilgileri tamamlandıktan sonra uygulamayla birlikte gönderilir.
- [x] Kullanıcının iznine bağlı, ayrı ayrı düzenlenebilir sabah/akşam yerel iOS bildirimleri ve test bildirimi kaynak kodunda hazır. Arkadaşlar için sunucu push bildirimi sunulmuyor.
- [ ] Uygulama arka planda/kapalı iken yerel bildirim teslimi fiziksel iPhone'da doğrulanır.
- [x] WidgetKit küçük/orta ana ekran widget'ı, App Group ve ayrı extension hedefi kaynak kodunda hazır. Açık izinle yalnız cihaz hareket sensörünün gün içi adım verisi kullanılır; HealthKit/konum/arkadaş verisi gruba yazılmaz. Widget anlık veri garantisi vermez.
- [x] Kullanıcının kendi e-posta uygulamasından isteğe bağlı destek yazışması hazır. Otomatik mesaj veya sağlık verisi gönderilmez.
- [ ] Ana uygulama ve widget için aynı takım, dağıtım sertifikası, App Group ve aynı sürüm/build numarasıyla Xcode arşivi alınır; imzalı IPA doğrulanır. Apple Developer iki App ID ve profil yapılandırması hazır, yerel Linux testi Xcode derlemesi değildir.
- [ ] Gerçek iPhone'da widget ekleme, veri yokluğu, gece yarısı sıfırlaması, widget izni iptali ve destek e-posta iptali test edilir.
- [ ] Alternatif uygulama simgeleri kurulmadı; mağaza değerlendirme bağlantısı yalnız doğrulanmış mağaza kaydıyla açılmalı.
- [x] Günlük, haftalık ve aylık adım hedefi ilerlemesi görüntülemek için izinli ve ölçülmüş günler kullanılır; gerçek sıfır ile eksik veri ayrılır. HealthKit ölçümleri kalıcı AppState veya arkadaş API'sine yazılmaz.
