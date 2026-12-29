# Nöbetçi AFK

**TeSMP (play.tesmp.net) · Minecraft 26.3** için hazırlanmış yerel AFK botu ve yönetim paneli.

Bot, sıradan bir 26.3 istemcisinin girişte yaptığı işi yapar: limbo teknesini sürer, açılan tabela düzenleme ekranlarına yanıt verir, sunucunun gönderdiği `show_dialog` giriş penceresini okur ve şifreyi o pencereye yazar. Sunucu tarafında hiçbir değişiklik, eklenti erişimi veya güvenlik kontrolü atlatma yoktur. Yalnızca sizin sahip olduğunuz hesaplarda ve izin verilen sunucularda kullanın.

## Öne çıkanlar

- **Çalışan giriş:** 26.3 `show_dialog` penceresi okunur, şifre `custom_click_action` (`tesmp:login`) ile iletilir.
- **Limbo uyumluluğu:** Tekne binişinde gerçek istemcinin paket sırası (`steer_boat → look → vehicle_move → tick_end`) ve tabela editorlerinde `update_sign` yanıtı üretilir.
- **Şifre diske yazılmaz:** Panelde girilen şifre yalnızca çalışma sürecinin belleğinde tutulur. Sunucu doğrulamayı tamamlayınca bellekten silinir. `ayar.json`, kayıtlar ve kaynak kodu şifre içermez.
- **Kullanıcı dostu panel:** Tek ekranda bağlantı ayarları, canlı giriş penceresi, durum göstergesi, kayıtlar ve sohbet vardır.
- **Otomatik kurtarma:** İstenirse kopan bağlantıda artan aralıklarla (15 → 30 → 60 → 120 → 300 sn) tekrar dener; sunucunun IP bekleme süresine uyar.

## Kurulum

Gerekenler: Windows 10/11, internet bağlantısı ve Node.js 22 veya üzeri.

1. Klasörü istediğiniz yere çıkarın.
2. `baslat.bat` dosyasına çift tıklayın. İlk açılışta gerekli paketler otomatik kurulur.
3. Tarayıcıda panel açılır: <http://localhost:3000>
4. Sunucu adı `play.tesmp.net`, port `25565`, sürüm `26.3` olarak hazır gelir. Kendi hesap adınızı ve şifrenizi yazıp **Botu başlat** düğmesine basın.

İsterseniz terminalde:

```powershell
npm install
npm start
```

Panel yalnızca `127.0.0.1:3000` üzerinde dinler; başka bilgisayarlardan erişilemez. Aynı portu kullanan başka bir kopya açıksa ikinci başlatma bunu bildirir.

## Kullanım

1. **Hesap ve şifre:** Şifre alanına yazdığınız değer yalnızca botu başlatırken giriş için kullanılır. Sayfa yenilendiğinde şifre alanı boş gelir.
2. **Otomatik giriş:** Sunucu giriş penceresini açtığında şifre otomatik olarak o pencereye iletilir. Panelde pencereyi görmeden önce gönderim tamamlanabilir.
3. **Elle giriş:** Otomatik gönderim yapılmazsa (şifre boş, oturum yeniden istendi vb.) giriş penceresi panelde görünür. Şifreyi o alana yazıp **Giriş yap** düğmesine basın. Yanlış/eksik bir düğmeye şifre gönderilmez.
4. **Yeşil ışık:** Bot doğrulamayı geçip hedef sunucuya girdiğinde yanar. Sıraya alındıysanız durum `Sunucuda` olur; kuyruk sıranız kayıtlarda görünür.
5. **Hareket:** Bot oyun dünyasına girdikten sonra, ayarladığınız aralıkla (en az 10 saniye, varsayılan 45 saniye) bakışını değiştirip hafifçe zıplayarak AFK kalmadığını gösterir.
6. **Durdur:** Bağlantıyı kapatır ve bellekteki geçici şifreyi hemen siler. Botu yeniden başlatmak için şifreyi tekrar girmeniz gerekir.

Gelişmiş ayarlardan giriş sonrası komut (örnek `/survival`) tanımlayabilir, hareket aralığını değiştirebilir veya otomatik yeniden bağlanmayı kapatabilirsiniz.

## Şifre ve gizlilik

- Şifre `ayar.json` dosyasına **hiçbir zaman** yazılmaz; API yanıtlarında geri gönderilmez; kayıtlara ve hata mesajlarına bastırılır.
- Eski bir sürümden kalan ve içinde düz metin `password` alanı bulunan `ayar.json`, ilk açılışta bu alanı belleğe alıp dosyayı şifresiz olarak yeniden yazar.
- Doğrulama başarılı olduğunda veya bot durdurulduğunda geçici şifre bellekten temizlenir. Otomatik yeniden bağlanma sırasında sunucu giriş penceresini tekrar açarsa panel sizden şifreyi yeniden ister.
- Bu proje şifrenizi toplamaz, dışarı göndermez veya bir sunucuya kaydetmez. Yalnızca yerel panelinize girdiğiniz değeri, sizin adınıza oyun sunucusunun kendi giriş penceresine iletir.
- **Önemli:** Bu paketle daha önce dağıttığınız sürümlerde veya yedeklerde düz metin şifre bulunuyorsa o dosyaları silin ve hesabınızın şifresini değiştirmeyi düşünün. Bu sürüm yalnızca kendi dosyalarını temizler; eski kopyaları, ekran görüntülerini veya sohbet geçmişini silemez.

## Sorun giderme

- **“Panel portu 3000 kullanımda”**: Daha önce açılan Nöbetçi AFK penceresini/Node sürecini kapatın. Farklı bir port için komut isteminde `set "PANEL_PORT=3001"` yazıp ardından `baslat.bat` dosyasını çalıştırın.
- **“Giriş düğmesi bulunamadı”**: Paneldeki canlı ekranı kontrol edin; sunucu yeni bir pencere türü gönderdiyse düğmeye elle basabilirsiniz. Gerekirse kayıtların son satırlarını paylaşın.
- **“Doğrulama zaman aşımına uğradı”**: Sunucu yoğun veya bağlantı yavaş olabilir. Birkaç denemeden sonra giriş yapılamıyorsa botu durdurup birkaç dakika bekleyin; sunucu aynı IP'den art arda başarısız girişlerde geçici bekleme uygular.
- **Şifre kabul edilmiyor**: Botu durdurup şifreyi kontrol ederek yeniden başlatın. Üç hatalı denemeden sonra otomatik yeniden bağlanma durur.
- **Bot sıraya alındı**: Bu bir hata değildir; TeSMP yoğunken oyuncuları sıraya alabilir. Bot sırada beklemeye devam eder.
- **Farklı sunucu/sürüm**: Bu sürüm özellikle TeSMP'nin 26.3 akışına göre test edilmiştir. Başka bir sunucuda limbo/doğrulama eklentisi farklı paketler bekliyorsa giriş tamamlanmayabilir.

## Doğrulama özeti

29 Aralık 2026 tarihli canlı testte (kendi hesabımızla, sunucu sahibinin izniyle) bot:

- 26.3 protokolüyle `play.tesmp.net:25565` sunucusuna bağlandı,
- limbo teknesine bindirildi ve iki tekne aşamasını tamamladı,
- hedef limbo alanında açılan 7 tabela editörüne `update_sign` yanıtı gönderdi,
- sunucunun `show_dialog` penceresini (`Giriş yap`, tek `password` alanı) doğru okudu,
- şifreyi `tesmp:login` için `custom_click_action` ile gönderdi,
- **“Giriş başarılı. İyi oyunlar!”** yanıtını aldı ve hedef sunucuya alındı,
- şifresiz hatırlanan oturumda ise pencereye gerek kalmadan doğrudan hedefe/kuyruğa girdi.

Canlı testlerde kullanılan parola yayın paketine, `ayar.json` dosyasına veya kaynak koda yazılmamıştır.

## Teknik dosya düzeni

| Dosya | Görev |
|---|---|
| `server.js` | Yerel HTTP panel, bot yaşam döngüsü, şifreyi yalnızca bellekte tutma, giriş penceresi otomasyonu |
| `uyum.js` | 26.3 limbo teknesi paket sırası ve tabela editörü `update_sign` yanıtları |
| `ekran.js` | 26.3 `show_dialog` NBT'sini okuma, giriş alanı/düğmesini bulma, `custom_click_action` üretme |
| `index.html` | Tek dosya, bağımlılıksız yerel panel arayüzü |
| `ayar.json` | Yalnızca gizli olmayan tercihler (sunucu, port, sürüm, kullanıcı adı, AFK aralığı). Şifre alanı yoktur. |
| `baslat.bat` | Windows için çift tıklamalı başlatıcı |
| `test/` | Ekran okuyucu ve tıklama paketi için çevrimdışı birim testleri |

## Yayınlama notları

- Yeni bir hesap/şifre ile ilk girişte otomatik pencere doldurmayı deneyin; sunucu oturumu hatırlıyorsa pencere hiç açılmayabilir, bu normaldir.
- Bu paket hiçbir kişisel şifre, oturum çerezi, erişim anahtarı veya kullanıcı adı içermez.
- `node_modules` yayın paketine dahil değildir; ilk açılışta `npm install` gerekir. Çevrimdışı dağıtım için `node_modules` klasörünü güvenilir bir kaynaktan üretip aynı dizine koyabilirsiniz.
- Sunucu sahibinin izni olmayan sunucularda bot kullanmayın. Oyuncularınızın yalnızca kendi hesaplarının şifresini girmesini sağlayın.

## Lisans

Bu proje olduğu gibi sunulur; kullanılan üçüncü taraf paketler kendi lisanslarına tabidir.
