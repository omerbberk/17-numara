# 17 Numara

Eski adı Son Dolmuş (27 Aralık 2026’ya kadar). Adres, depo ve kayıt anahtarları `son-dolmus` olarak kaldı; anahtarlar değişirse oyuncuların ilerlemesi silinir.

> **Geçerli sürüm: 14 gece (24 Aralık, akşam).** Aşağıdaki "On dört gece" bölümü, eski 5 duraklık tasarımla çeliştiği yerde geçerlidir.

## On dört gece

| Gece | Durak | Yeni kural | Ortalama oyuncu geçme oranı (hesapla) |
|---|---|---|---|
| 1 | 4 | Kapı ve ayna | %100 |
| 2 | 5 | **IŞIK**: farlar yaratığı 2,2 sn yerinde tutar | %100 |
| 3 | 6 | **Zil**: aynada ayağa kalkan iner, kapı o inene kadar açık kalmalı; kimse kalkmadıysa zil sahtedir | %94 |
| 4 | 7 | **Kapı yolda zorlanır**: önce parmaklar, sonra yüz; KAPI ile çekilir | %93 |
| 5 | 8 | **Kar**: insanın ayak izi vardır, diğerlerinin yoktur | %94 |
| 6 | 8 | **Yolda duran biri**: insansa DUR, değilse KORNA | %87 |
| 7 | 8 | **Para üstü** | %75 |
| 8 | 9 | **Lamba söner** + **kopya yolcu** | %72 |
| 9 | 9 | **Motor durur**: ibre yeşildeyken KONTAK | %72 |
| 10 | 9 | **Cam yazısı** | %64 |
| 11 | 10 | **Telsiz yalan söyler** | %58 |
| 12 | 10 + uzun yol | **Yol ayrımı** | %41 |
| 13 | 11 + uzun yol | **Arkadaki 17** | %41 |
| 14 | 12 + uzun yol | Hepsi, kar altında; gerçek final veya gizli son | %37 |
| ∞ | 7'şer | **Sonsuz gece**: 14. geceden sonra açılır, her seferde sertleşir, rekor tutulur | ortanca 17 durak |
| ★ | değişir | **Günün seferi**: 1. geceden sonra açılır; o gün herkese aynı yol, kart olarak paylaşılır | ortanca 28 durak |

### Altı yeni özellik (24 Aralık, Ömer: "hepsini ekle")
- **Para üstü:** yolda bir yolcu para uzatır, konsolda üç seçenek çıkar (1/2/3 tuşları da çalışır). Yanlış ya da geç cevapta yolcu iner, kayıp sayılır. Yeşil, delikli **eski para** uzatan insan değildir: alırsan hepsi bir sıra öne geçer, doğrusu dokunmayıp aynadan bulmak.
- **Cam yazısı:** kapı camı buğulanır, biri parmakla yazar. İçeriden yazılan doğrudur. **Ters yazı dışarıdan yazılmıştır ve yalandır.** Harfler `src/writing.js` içinde çizgi çizgi tanımlı; yeni bir cümle ancak oradaki harflerle yazılabilir (testli).
- **Yol ayrımı:** kendi saatinde işler, KAPI = SOL, IŞIK = SAĞ. Köprü kısa, dağ yolu bir durak uzun. Kapalı köprüye giren suya uçar; nazar bir kez geri çevirir. Seçmeyen düz gider, yani köprüye. Gecenin ilk ayrımında köprü hep kapalıdır ve telsiz doğru söyler. "Tamam" demeyen ses köprüye çağırıyorsa yalandır.
- **Arkadaki 17:** aynada önce iki far, sonra dolmuşun kendisi belirir. Tam arkandayken birini indirmek için fren yaparsan çarpar. 1,7 sn sonra geride kalır.
- **Yolcu hikâyeleri:** altı yolcunun dörder bölümlük hikâyesi. Bölümler o yolcu 1., 2., 4. ve 6. kez eve varınca defterde açılır; hikâyesi biten yolcu ikinci cümlesini değiştirir.
- **Sessiz sefer:** 14. geceden sonra açılır. Telsiz ve ipucu yok, süreler %4–8 kısa. Sessiz geçilen gecenin altında çizgi durur. Günün seferinde kapalıdır.
- Zorluk ölçümü hesapla yapılan bir tahmindir; gerçek oyuncu verisi değildir.

- Sayılar `src/nights.js` içinde. Yeni kuralın ipucu yazısı bir iki gece sonra kaybolur.
- Geceyi geçmek için yolcuların **en az yarısı** eve varmalı. İlerleme tarayıcıda saklanır, geçilen geceler menüden seçilir.
- **KAPI her basışta kapanır.** Durakta bırakılan insanın yerine "Yok" biner; art arda basmak, eşya olsa bile hiçbir geceyi geçirmez (testli).
- 2. geceden itibaren kapı açık oyalanan şoföre yaratık gelir.
- **Zil:** yolda ~1,5. saniyede çalar, "DURACAK" yanar, en eski yolcu ayağa kalkar. O inmeden kapanırsa koltuğunda "Yok" oturur. Tür adları: `inen`, `telas` (yaratık daha erken gelir, IŞIK gerekir), `aktarma` (biri iner biri biner), `zil` (sahte).
- **Yolda duran biri ve duran motor** kendi saatinde işler: yol, karartma ve koltuklar o sırada durur. Yolda durana 2,3–2,9 sn, motora 6,5–7,5 sn vardır. Kontak ıskalanırsa motor boğulur: 0,55 sn kilit, 0,9 sn ceza.
- **Torpido:** geceye tek eşya. Fener (1. geceden sonra) iki flaş ekler · kaset (3.) insan olmayan yaklaşınca bozulur, sessiz oynayan için simgesi titrer · nazar (6.) bir kez korur, sonra çatlar. Günün seferinde eşya yok, herkes eşit.
- **Gizli son:** on dört gecenin hiçbirinde yolcu kaybedilmezse son yolcudan sonra şoför de iner, garajda sabah olur. Kayıpsız geceler menüde kırmızı noktayla görünür.
- **Ses** kulaklıkta yönlüdür (`src/audio.js` › `from`): kapı sağda, koltuklar arkada, yol önde. Titreşim `src/haptics.js`; iPhone Safari desteklemez.
- Tarayıcıda saklananlar: `son-dolmus-` önekiyle `night, muted, language, seen, record, clean, item, daily, secret, silent, quiet, home`.
- **Yaratık havuzu:** gulyabani, karakoncolos, alkarısı, hortlak, itbarak, çarşamba. Her durakta torbadan rastgele, art arda aynısı gelmez. Yürüyüşleri farklı ama hiçbiri yer atlamaz.
- Durak türleri `src/stops.js` içinde: tek, takip, cift, sahte, cifte, bekle, tuzak, kapis, inen, telas, aktarma, zil, grup, kos, kiyamet.
- **Yerler (11):** garaj hep ilk, son durak hep son. Açık: mezarlık, fabrika, sahil, hastane, okul, pazar, istasyon. Sessiz (bekle/tuzak): köprü altı, tünel. Yeni yer eklemek: `src/stops.js` listesi + `src/framing.js` kırpma ve yürüyüş noktası + `src/strings.js` adı.
- Tuşlar: Boşluk = KAPI / DUR / KONTAK / SOL, F = IŞIK / KORNA / SAĞ, 1–3 = para üstü.

### Telsiz, konuşma, huylar, hikâye, defter (24 Aralık, Ömer: "hepsini ekle")
- **Telsiz:** ikinci duraktan itibaren yolda sıradaki durağı söyler. Gerçek merkez cümleyi hep "tamam" ile bitirir (sesinde de kapanış bip'i var). 11. geceden itibaren hatta başkası da var: "tamam" demez, sesi kalın ve ağırdır. Üç yalan: yolcu yok / binenler bizden / biri daha geliyor. Lamba sönükken telsiz susar.
- **Konuşma:** her yolcu binince tek cümle söyler. Sahte, daha önce söylenmiş bir cümleyi aynı ezgiyle tekrarlar.
- **Huylar** (`crossing`, `src/stops.js`): gulyabaniye ışık işlemez · karakoncolos tanıdık sesle "bekle" der · alkarısı yolcu yürürken durur, binince süzülür · hortlak kapı yüzüne kapanırsa yolda zorlar (4. geceden itibaren) · itbarak geç görünür, koşar · çarşamba karısı durmuş gibi yapar. Hiçbiri yer atlamaz; testi gerçek oyunun her karesini ölçer.
- Alkarısı ilk fikirde "sen aynaya bakarken" yürüyecekti; tarayıcı oyuncunun nereye baktığını bilemediği için yolcunun binişine bağlandı.
- **Hikâye:** her geçilen gece bir ipucu, 14. gecede boş şoför koltuğu ya da gizli son. Metinler `src/strings.js` › `story`, görsel sırası `src/story.js`. Kaset, boncuk, kardaki iz, fener ve 5–6 numara `blender/ipucu/` ile yapıldı.
- **Defter:** karşılaşılan yaratıklar ve ipuçları, tarayıcıda saklanır (`son-dolmus-seen`, `-record`, `-night`).

---

# İlk tasarım · 5 duraklık prototip

Tarayıcıda, telefonda ve bilgisayarda oynanan yaklaşık 2 dakikalık korku oyunu. Gece son seferi yapan dolmuşun şoförüsün. İnsanları al, insan olmayanı alma. Aldıysan aynadan bul ve indir.

## Zemheri seferi

25 Aralık ile 6 Ocak arasında günün seferi Zemheri seferine döner. Yola kar yağar ve Karakoncolos farların önünde yolu keser.

- Soru sorar: nereden geliyorsun, nereye gidiyorsun, ne taşıyorsun, kimsin sen.
- Üç cevaptan yalnız birinin içinde “kara” geçer. Karpuz, Sakarya ve makarna tuzaktır; Ankara, fukara ve makara değildir. İngilizcede kelime “black”.
- Yanlış cevap ya da susmak seferi bitirir. İlk seferde iki soru, sonrakilerde bir soru gelir; süre 7 saniyeden 3,6 saniyeye iner.
- 31 Aralık’ta adı “Yılın son seferi” olur. On dört gece ve sonsuz gece bundan etkilenmez.

Kural uydurma değil: Pertev Naili Boratav, *100 Soruda Türk Folkloru*, s. 90-91.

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
