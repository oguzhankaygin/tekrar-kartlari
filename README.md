# Aralıklı Tekrar Kartları

Ders notlarından kart çıkar, desteler oluştur ve sınava kadar hangi kartları tekrar edeceğini planla. Site statiktir ve API anahtarı gerektirmez.

[Tarayıcıda kullan](https://oguzhankaygin.github.io/tekrar-kartlari/)

Telefonda tarayıcı menüsündeki **Ana ekrana ekle** (iPhone’da Paylaş → Ana Ekrana Ekle) seçeneğiyle uygulama gibi açabilirsiniz; bir kez açıldıktan sonra internetsiz de çalışır.

## Üç kullanım yolu

1. **Çevrimdışı kural modu.** Markdown notlarını yapıştır veya örnek notu doldur. **Kartları çıkar** düğmesiyle tanımları, soru-cevap çiftlerini, başlık açıklamalarını, `{{boşlukları}}` ve terim çevirilerini bul. Önizlemede kartları düzenle, seç veya çıkar. Seçimini etkin desteye ekle.
2. **Claude’da aç.** Hazır istemi panoya kopyala ve kendi Claude hesabında gönder. Pano izni yoksa ekrandaki istemi seçip kopyala.
3. **Claude’un yanıtını yapıştır.** JSON yanıtını önizlemeye ekle. Uygulama kart şemasını ve kaynak alıntısının notlarda birebir bulunduğunu kontrol eder. Atlanan öğe sayısını gösterir.

## Ders kaydından rehber

- **YouTube:** Altyazısı olan videonun açıklamasının altındaki **Transkripti göster** seçeneğini aç. Metni zaman damgalarıyla birlikte kopyala. [YouTube Yardım](https://support.google.com/youtube/answer/15930243)
- **Zoom veya Teams:** Erişebildiğin ders kaydını ya da toplantı özetini aç. Transkript veya altyazı hazırsa ve indirme iznin varsa, VTT biçimini seçip dosyayı indir. [Zoom Desteği](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=0064927), [Microsoft Desteği](https://support.microsoft.com/en-us/teams/meetings/start-stop-and-download-live-transcripts-in-microsoft-teams)
- **Kurum video sistemi:** Varsa altyazı dosyasını indir veya transkripti kopyala.

1. **Ders kaydından rehber** bölümüne metni yapıştır veya `.vtt`, `.srt` ya da `.txt` dosyasını seç. Zamanlardan videoya atlamak için HTTPS YouTube bağlantısını da girebilirsin.
2. **Çevrimdışı rehberi hazırla** ile zaman aralıklarını, bölümlerin ilk cümlelerini, sık geçen terimleri ve bulunan kartları gör. Zaman damgası yoksa bölümler metin uzunluğuna göre oluşturulur.
3. İstersen **Claude ile özet ve soru hazırla** alanında tüm transkripti veya bir bölümü seç. 24.000 karakterlik istem sınırını ve kesilen karakter sayısını kontrol et. İstemi kendi Claude hesabında gönder ve JSON yanıtını rehbere ekle. Uygulama kart ve soru alıntılarını kontrol eder, atlanan öğeleri ve düzeltilen zamanları bildirir.
4. **Kartları önizlemeye ekle** ile istediğin kartları düzenleyip etkin desteye aktar. Rehberi **Markdown indir** ile kaydet veya **Yazdır / PDF kaydet** seçeneğinde tarayıcının **PDF olarak kaydet** hedefini kullan.

Otomatik altyazılardaki terim, ad ve zaman hataları rehbere yansıyabilir. Telif ve erişim koşullarına uymak için yalnızca erişim hakkın olan kayıtları kullan.

## Deste ve tekrar

Her deste için yeni kart sınırını (başlangıçta 20) ve isteğe bağlı sınav tarihini ayarla. Çalışırken **Boşluk** ile yanıtı aç ve **1–4** ile Tekrar, Zor, İyi veya Kolay puanı ver. SM-2 puanı sonraki tekrar tarihini belirler. Gelecekteki sınav için kartlar en geç sınavdan önceki güne alınır. Aynı gün çalışılan kart tekrar sıraya girmez. Doğruluk, Zor, İyi ve Kolay değerlendirmelerinin tüm değerlendirmelere oranıdır.

Etkin desteyi Anki TSV veya CSV olarak indirebilirsin. Anki’de HTML alanları ve üçüncü sütunda etiketler için TSV başlıkları bulunur. Tüm desteleri ve tekrar geçmişini JSON olarak yedekle. İçe aktarmada aynı kimlikli destelerin kartları ve geçmişi birleştirilir, yerel deste ayarları korunur.

## Gizlilik

**Verilerimi bu tarayıcıda sakla** onayıyla notlar, desteler ve tekrar geçmişi yerel depolamaya yazılır. Onayı kaldırmak bu tarayıcıdaki kaydı siler. **Verilerimi sil** açık oturumu da temizler. Claude’a gönderme adımında notlar Claude’a aktarılır. Transkript, rehber, önizleme ve Claude yanıtı oturumda tutulur. Desteye eklediğin kartların kaynak alıntıları da kartla birlikte saklanabilir. Dışa aktarılan dosyaları cihazında yönetebilirsin.

## Yerel çalıştırma ve test

```sh
python3 -m http.server -d docs
```

Tarayıcıda `http://localhost:8000` adresini aç. GitHub Pages kaynağı olarak `docs/` dizinini seç. İlk başarılı yüklemeden sonra site çevrimdışı kullanılabilir.

```sh
npm test
for dosya in docs/*.js docs/lib/*.js; do node --check "$dosya" || exit; done
```

Testler Node.js 22 ile çalıştırılır.

## Sınırlamalar

Kural modu Markdown’ın tamamını yorumlamaz. Terim çifti algılaması parantezli satırlarda biçime bakar ve dil tespiti yapmaz. Claude içe aktarması 100.000 karakter ve 200 geçerli öğeyle sınırlıdır. Kaynağın varlığı, kartın içerik açısından doğru olduğunu garanti etmez. Desteler cihazlar arasında eşitlenmez.

## Gerekli bilgiler

Yok.
