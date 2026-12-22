# StepStamp: arkadaşlık

- **Arkadaşlar** ekranında görünen ad, benzersiz kullanıcı adı ve güçlü parola ile hesaba girip tek kullanımlık, en çok 24 saat geçerli bağlantı oluştur.
- Arkadaş bağlantıyı kendi telefonunda açar, kendi hesabına giriş yapar veya yeni bir hesap oluşturur ve kabul eder. Kabulden önce listelerde arkadaşlık görünmez. Bağlantıyı paylaşmadan veya karşı taraf açmadan uygulama kimseye ileti göndermez.
- Aynı hesapla farklı cihazlarda giriş yapılabilir. Parola cihazda depolanmaz, sunucuda scrypt ile hash edilir. HTTPS, HttpOnly Secure SameSite oturum çerezi, 30 günlük oturum, 365 günlük giriş yapılmayan hesap silme ve giriş sınırları vardır. Kayıtta tek kullanımlık kurtarma kodu gösterilir; kod ile parola yenilenir ve önceki kod, oturumlar, davetler ve gönderilmiş paylaşımlar geçersiz olur. Çıkış sadece tarayıcıdaki oturumu; parola ile profil silme tüm sosyal veriyi kaldırır.
- Adım ve konum paylaşımı bağımsızdır ve başlangıçta kimseyle açık değildir. Kabul edilen bir arkadaş için, her paylaşımı gönderici ayrı ayrı başlatır. Önceki yerel kişiler çevrimiçi arkadaş değildir.
- **Adımlar:** tarihi doğrulanabilen bugünkü adım kaydı bir defalık gönderilir. Bir sonraki toplam otomatik paylaşılmaz. Kayıt en geç 24 saatte görünmez olur veya gönderici önceden kaldırabilir.
- **Konum:** onaydan sonra tarayıcıdan tek bir konum alınır. Gönderilmeden önce yaklaşık 1 km'lik çözünürlüğe yuvarlanır ve 15 dakika sonra görünmez olur. Tam konum, hareket geçmişi, rota ve fotoğraflar sosyal sunucuya gitmez. Arka planda veya canlı takip yapılmaz. Konum isteğini reddetmek adım paylaşımını etkilemez.
- Alıcı zaten gördüğü bilgiyi kendi cihazında kaydedebilir. Paylaşımı kaldırmak yeni görüntülemeyi kapatır, kaydedilmiş kopyaları geri alamaz. Profil silinince veya arkadaşlık kaldırılınca ilgili paylaşımlar artık görülemez.

## İki oturumla test

Node.js 24 ve npm ile:

```sh
npm ci
npm test
npm run lint
npm run build
PORT=8787 npm start
```

Bir normal ve bir gizli pencereyi `http://127.0.0.1:8787` üzerinde aç. İlkinde davet oluştur, ikincisinde linki açıp kabul et. Ardından iki tarafta listeyi kontrol et. Bugün tarihli sentetik bir antrenman kaydından adım paylaş, karşı tarafta yenile ve yalnız adımı gördüğünü kontrol et. Konumu ayrıca onayla; yaklaşık alanı doğrula. İki paylaşımı ayrı ayrı durdurmayı ve arkadaşlığı kaldırmayı dene. `vite preview` ve yalnız statik barındırma sosyal API sunmaz. Diğer yerel işlevler sosyal profil gerektirmez.

## Ayrı HTTPS dağıtımı

```sh
STEPSTAMP_ORIGIN=https://<stepstamp-alan-adı> docker compose -f compose.social.yml up -d --build
```

Alan adı/HTTPS ön uç üzerinden **arayüz ve API aynı kökten** servis edilmeli. Ters vekili VPS üzerinde `127.0.0.1:8791` adresine yönlendir; HTTP'yi HTTPS'ye yönlendir ve çıkış portunu internete açma. SQLite veri birimini yeniden derlemeler arasında koru ve yalnız aktif hesap/arkadaşlık ilişkilerini alan `server/backup.mjs` ile yedekle (paylaşılan adım/konum/sessions/davetler dışarı aktarılmaz). İlk sürüm tek kopya içindir; çoklu sunucu/ölçekleme öncesinde depolamayı ayrıca tasarla. Üretim öncesinde telefonlar arasında HTTPS kabul ve konum izni akışını test et. Takma ad, isteğe bağlı adım ve yaklaşık konum paylaşımı, saklama ve kaldırma koşullarını gizlilik metnine yansıt.

Keyubu dağıtım detayları: [ops/KEYUBU_DEPLOY_TR.md](ops/KEYUBU_DEPLOY_TR.md). Native köprüsü gerçek HTTPS origin build ayarıyla bağlanır; ayar yoksa arkadaş hesabı yapılandırılmadı mesajı verir. Davet linkini uygulamada yapıştırıp kabul edebilir. iOS cihaz testi ve kurtarma akışının fiziki cihaz doğrulaması olmadan halka açık dağıtıma geçme.
