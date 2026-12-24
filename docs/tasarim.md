# Son Dolmuş

> **Geçerli sürüm: 7 gece (24 Aralık).** Aşağıdaki "Yedi gece" bölümü, eski 5 duraklık tasarımla çeliştiği yerde geçerlidir.

## Yedi gece

| Gece | Durak | Yeni kural | Ortalama oyuncu geçme oranı (hesapla) |
|---|---|---|---|
| 1 | 4 | Kapı ve ayna | %100 |
| 2 | 5 | **IŞIK**: farlar yaratığı 2,2 sn yerinde tutar, gece başına 3 flaş | %100 |
| 3 | 6 | **Kapı yolda zorlanır**: önce parmaklar, sonra yüz; KAPI ile çekilir | %98 |
| 4 | 7 | **Lamba söner**: IŞIK ile yakılır, uzun karanlıkta içeri biri biner | %95 |
| 5 | 8 | **Kopya yolcu**: içeridekinin aynısı biner, kıpırdamaz | %76 |
| 6 | 9 | **Telsiz yalan söyler** | %54 |
| 7 | 10 | Son gece, gerçek final | %28 |
| ∞ | 6'şar | **Sonsuz gece**: 7. geceden sonra açılır, her seferde sertleşir, rekor tutulur | ortanca 17 durak |

- Sayılar `src/nights.js` içinde. Her gece kaçış payı, karartma aralığı, zorlama ve karanlık süresi kısalır. Yeni kuralın ipucu yazısı bir iki gece sonra kaybolur.
- Geceyi geçmek için yolcuların **en az yarısı** eve varmalı. İlerleme tarayıcıda saklanır, geçilen geceler menüden seçilir.
- **KAPI her basışta kapanır.** Durakta bırakılan insanın yerine "Yok" biner; art arda basmak hiçbir geceyi geçirmez.
- 2. geceden itibaren kapı açık oyalanan şoföre yaratık gelir.
- **Yaratık havuzu:** gulyabani, karakoncolos, alkarısı, hortlak, itbarak, çarşamba. Her durakta torbadan rastgele, art arda aynısı gelmez. Yürüyüşleri farklı ama hiçbiri yer atlamaz.
- Durak türleri `src/stops.js` içinde: tek, takip, cift, sahte, cifte, bekle, tuzak, kapis, sikisik, grup, kos, kiyamet.
- **Yerler (11):** garaj hep ilk, son durak hep son. Açık: mezarlık, fabrika, sahil, hastane, okul, pazar, istasyon. Sessiz (bekle/tuzak): köprü altı, tünel. Yeni yer eklemek: `src/stops.js` listesi + `src/framing.js` kırpma ve yürüyüş noktası + `src/strings.js` adı.
- Tuşlar: Boşluk = KAPI, F = IŞIK.

### Telsiz, konuşma, huylar, hikâye, defter (24 Aralık, Ömer: "hepsini ekle")
- **Telsiz:** ikinci duraktan itibaren yolda sıradaki durağı söyler. Gerçek merkez cümleyi hep "tamam" ile bitirir (sesinde de kapanış bip'i var). 6. geceden itibaren hatta başkası da var: "tamam" demez, sesi kalın ve ağırdır. Üç yalan: yolcu yok / binenler bizden / biri daha geliyor. Lamba sönükken telsiz susar.
- **Konuşma:** her yolcu binince tek cümle söyler. Sahte, daha önce söylenmiş bir cümleyi aynı ezgiyle tekrarlar.
- **Huylar** (`crossing`, `src/stops.js`): gulyabaniye ışık işlemez · karakoncolos tanıdık sesle "bekle" der · alkarısı yolcu yürürken durur, binince süzülür · hortlak kapı yüzüne kapanırsa yolda zorlar (3. geceden itibaren) · itbarak geç görünür, koşar · çarşamba karısı durmuş gibi yapar. Hiçbiri yer atlamaz; testi gerçek oyunun her karesini ölçer.
- Alkarısı ilk fikirde "sen aynaya bakarken" yürüyecekti; tarayıcı oyuncunun nereye baktığını bilemediği için yolcunun binişine bağlandı.
- **Hikâye:** her geçilen gece bir ipucu, 7. gecede boş şoför koltuğu. Metinler `src/strings.js` › `story`, görseller `ipucu-1..6`, `son-ayna`. 5 ve 6 numara `blender/ipucu/` ile yapıldı.
- **Defter:** karşılaşılan yaratıklar ve ipuçları, tarayıcıda saklanır (`son-dolmus-seen`, `-record`, `-night`).

---

# İlk tasarım · 5 duraklık prototip

Tarayıcıda, telefonda ve bilgisayarda oynanan yaklaşık 2 dakikalık korku oyunu. Gece son seferi yapan dolmuşun şoförüsün. İnsanları al, insan olmayanı alma. Aldıysan aynadan bul ve indir.

## Oyuncunun iki hareketi
1. **KAPI**: kapıyı kapatır ve dolmuşu yürütür (düğme veya Boşluk tuşu). Yalnız kapı tam açıkken çalışır.
2. **Aynadaki yolcuya dokunmak**: o koltuktakini indirir (fare veya parmak).

Başka tuş, envanter, menü yok.

## Kamera ve ekran
- Kamera sabit: şoför koltuğundan sağdaki açık kapıya bakış. Kapının dışında durak, ıslak yol ve karanlık derinlik.
- **Dikiz aynası ekranın üst ortasında ve büyük.** Yatay ekranda genişliğin ~%55'i, dikey telefonda ~%94'ü. Ayna oyunun yarısıdır, süs değildir.
- Ayna, koltukları önden gösterir (yolcular bize bakar). 9 koltuk: 3 sıra, her sırada solda 2, koridor, sağda 1.
- Göğüste: YOLCU sayacı (kırmızı LED), KAPI düğmesi, "SON SEFER" tabelası, sallanan nazar boncuğu.
- Dikey telefonda sıra: ayna üstte, kapı ortada, büyük KAPI düğmesi altta. Dokunma alanları en az 44 px.
- Düşük iç çözünürlükte çizilir (yatayda yükseklik 360, dikeyde genişlik 360 piksel), `image-rendering: pixelated` ile büyütülür. Yazılar ve düğmeler DOM'da, net.

## Bir durağın akışı
1. **Yol** (~6,5 sn; aynada kimse yokken ~4 sn): dışarısı akar, sokak lambaları içeriyi süpürür. Aynayı inceleme zamanı.
2. **Yanaşma** (~1 sn), fren sesi.
3. **Kapı açılır** (0,7 sn). Karanlıktan birileri yürür (3–3,6 sn).
4. İnsan eşiği geçince biner: sayaç artar, bozuk para sesi gelir, aynadaki koltuğunda belirir.
5. **KAPI**: 0,55 sn'de kapanır. Dışarıda kalan ne varsa cama yapışır, sonra dolmuş yürür ve geride kalır. Doğru karar da korkutmalı.

## Kapıdaki tehlike
- **Kovalayan**: insanın arkasından gelen yaratık. Eşiğe kapı tam kapanmadan ulaşırsa oyun biter. Son insan bindikten sonra eşiğe ulaşma süresi: ilk karşılaşmada 1,7 sn, sonrakilerde en az 1,2 sn.
- Kapıyı erken kapatırsan insan dışarıda kalır, cama vurur, kurtarılamaz.
- Herkese hemen kapatmak hayatta tutar ama 0 kişi eve varır. Sonuç ekranı bunu açıkça söyler.

## Aynadaki tehlike (oyunun asıl farkı)
İnsan kılığında binen iki tür var. Kapıda insandan ayırt edilemezler, sayacı da artırırlar:
- **Yok**: aynada koltuğu boş görünür. Ama minder çökmüştür ve yanındaki cam buğuludur. Sayaç ile aynadaki kişi sayısı tutmaz.
- **Ters**: aynada yüzü değil ensesi görünür.

İnsan olmayan binince en arka sıraya oturur. Yolda iç ışık belirli aralıklarla (2,2 sn) bir an kararır (0,25 sn) ve **her kararmada bir sıra öne gelir**. En öndeyken bir kararma daha olursa oyun biter. Duraklarda ilerlemez. Süre çubuğu yok, oyuncu tehlikeyi aynada yaklaşmasından anlar.

**Para uzatma anı** (imza sahnesi): "Yok" türü bindikten sonraki yolda, kararma sonrası sağ alttan kadraja avcunda iki madeni para olan bir el uzanır. Altyazı: "Bir kişi uzatır mısınız?" Aynada o koltuk boştur.

**İndirme**: koltuğa dokununca ani fren, ışık bir an söner, döner. Koltuk boştur.
- İnsan değilse: sayaç 1 azalır, dışarıda silueti görünür, geride kalır. Altyazı yok, kısa bir rahatlama.
- İnsansa: sayaç 1 azalır, yol kenarında sana bakakalır. Altyazı: "O insandı."

## Beş durak
| # | Yer | Ne olur | Öğrettiği |
|---|---|---|---|
| 1 | Garaj | Tek insan | "Yolcuyu al. Binince KAPI'ya bas." |
| 2 | Mezarlık | İnsan + kovalayan gulyabani | "Arkasındakini alma." |
| 3 | Fabrika | İki kişi biner, biri **Yok**. Sonraki yolda para uzatma anı | "Aynada görünmeyen insan değildir. Koltuğuna dokun." |
| 4 | Köprü altı | 5 sn kimse yok, ses çekilir. Sonra direğin arkasından yaşlı adam çıkar, yavaş yürür | Sabır |
| 5 | Sahil | Üç kişi koşar (biri **Ters**), arkalarında karakoncolos | Hepsi birden |
| Son | Son durak | Şafak. Yolcular tek tek iner, sayaç geriye sayar | Rahatlama |

- 1, 2 ve 3 her turda aynı tür, karakterler değişir. 4 ile 5'in sırası ve 5'teki kurgu tohuma göre değişir: "tek başına alkarısı, kimse yok" seçeneği de 4. durakta çıkabilir.
- Eve varabilecek insan sayısı tohuma göre hesaplanır ve sonuçta "5/6 yolcu eve vardı" diye yazılır.
- Son durağa indirilmemiş insan olmayan yolcuyla varılamaz: son yolda mutlaka öne ulaşır.

## Bitişler
- **Kapıdan girdi**: karanlık, yaratığın yüzü tam ekran 0,8 sn, "Kapıyı geç kapattın."
- **Aynadan geldi**: ayna boş, sonra hemen arkanda yüz, "Aynaya bakmadın."
- **Son durak**: kaç yolcu eve vardı, hangi durakta kaybettin, tekrar, paylaş.

## Ton
Kasım gecesi, sis ve ince yağmur, sodyum lambası turuncusu ile soğuk yeşil gölge. Eski dolmuş: vinil koltuk, püsküllü tavan şeridi, radyodan cızırtı. Kan ve parçalanma yok, korku yüz, sessizlik ve yanlış giden sıradan ayrıntılardan gelir. Karakterlerin tamamı yetişkin.

## Sınırlar
- Özgün iş. Başka oyunun adı, görseli, sesi, kodu veya yaratığı kullanılmaz. Asansör yok.
- Gerçek marka, plaka, banknot, kişi yok.
- Yanıp sönme saniyede 3'ü geçmez (ışığa duyarlılık). `prefers-reduced-motion` açıkken sarsıntı kapanır.
- Dış ağ isteği, analitik, reklam, çerez yok. İlk yükleme toplamı 6 MB altı.
