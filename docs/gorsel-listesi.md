# Görsel listesi (iki iş emrinin ortak sözleşmesi)

Klasör: `public/art/`. Biçim: WebP. Saydam olması gerekenlerde gerçek alfa kanalı. Toplam 5 MB altı.

## Yürüyen karakterler
İki kare yan yana, eşit genişlikte: solda sol ayak önde, sağda sağ ayak önde. Dosya 768×768, her kare 384×768. Tam boy, önden, bize doğru yürüyor, ayak tabanı alt kenardan 16 px yukarıda, baş üstten en az 24 px aşağıda. Saydam zemin.

| Dosya | Kim |
|---|---|
| `kadin.webp` | 50'lerinde, mantolu, başı açık veya eşarplı, elinde pazar poşeti |
| `isci.webp` | 40'larında işçi, kaban, elinde sefer tası |
| `yasli.webp` | 70'lerinde adam, kasket, baston |
| `ogrenci.webp` | 20'lerinde üniversite öğrencisi, sırt çantası, kapüşonlu |
| `hemsire.webp` | 30'larında hemşire, forma üstüne hırka |
| `bekci.webp` | 50'lerinde gece bekçisi, düz lacivert mont, elinde fener, arma yok |
| `gulyabani.webp` | Çok uzun, uzun sakallı, yırtık cübbeli, kolları dizine inen dev |
| `karakoncolos.webp` | Kambur, kapkara ıslak kıllı, küçük parlak gözlü, buzlu |
| `alkarisi.webp` | Solgun, ıslak uzun saçlı, uzun kırmızı elbiseli, parmakları fazla uzun |

## Koltuktaki ters yolcu
Oturan kişinin **ensesi**, omuzdan yukarısı, 384×384, saydam. Kıyafet yürüyen hâliyle aynı.
`ters-kadin.webp`, `ters-ogrenci.webp`, `ters-isci.webp`

## Tam ekran yüzler
768×768, zemin siyaha erir (saydamlık gerekmez), yüz kadrajı doldurur, kan yok.
`yuz-gulyabani.webp`, `yuz-karakoncolos.webp`, `yuz-alkarisi.webp`, `yuz-yok.webp` (hatları silinmiş, pürüzsüz insan yüzü)

## Durak arka planları
1280×720, göz hizası 1,6 m, ufuk çizgisi yüksekliğin %46'sında, ön planda boş ıslak asfalt, ortası yürüyen biri için açık. İnsan, yaratık, araç, okunur yazı yok.
`durak-garaj.webp`, `durak-mezarlik.webp`, `durak-fabrika.webp`, `durak-kopru.webp`, `durak-sahil.webp`, `durak-son.webp` (şafak, açık fırın ışığı, güvenli his)

## Diğer
- `el-para.webp`: sağ alttan sola uzanan yetişkin eli, avuç yukarı, iki sade madeni para, parmaklar biraz fazla uzun. 768×512, saydam, bilek sağ alt kenardan çıkar.
- `kapak.webp`: açılış görseli 1280×720. Dolmuşun içi, dikiz aynasında boş koltuk, sağ altta uzanan el. Yazı yok, üst üçte bir sakin (başlık DOM'da).

## Üçüncü tur ekleri
- **Cama yapışmış yaratıklar** (768×768, saydam, belden yukarı, önden, iki avuç cama basılı, yüz kadrajın ortasında ve cama çok yakın): `cam-gulyabani.webp` (kapıya sığmak için eğilmiş), `cam-karakoncolos.webp` (cama tırmanmış), `cam-alkarisi.webp` (alnı cama dayalı).
- `el-izi.webp` (512×512, saydam): camda kalan gerçekçi ıslak avuç izi, parmaklar biraz uzun, aşağı süzülen birkaç damla, çevresinde çok hafif buğu. Beyaz leke değil; arkası görünür.
- **Arkadan uzaklaşan yolcular** (768×768, iki yürüyüş karesi, `gorsel-listesi` yürüyüş kurallarıyla aynı): `arka-kadin.webp`, `arka-isci.webp`, `arka-yasli.webp`, `arka-ogrenci.webp`, `arka-hemsire.webp`, `arka-bekci.webp`. Şafak ışığı, kıyafet önden hâliyle aynı.

## On gece sürümü ekleri (Blender, `blender/ipucu/sahne.py`)
- `ipucu-kaset.webp`, `ipucu-nazar.webp`, `ipucu-iz.webp` (768×768): bantı saçılmış kaset, çatlak nazar boncuğu, köprüye giden tek yönlü lastik izi.
- `esya-fener.webp`, `esya-kaset.webp`, `esya-nazar.webp`, `esya-nazar-kirik.webp` (192×192): torpido eşyaları.
- `son-sabah.webp` (768×768): `ipucu-2`'deki garajın sabahı; eksik anahtar yerinde, saat 06.10.

## On dört gece sürümü ekleri (Blender, `blender/ipucu/sahne.py`)
- `ipucu-para.webp`, `ipucu-levha.webp`, `ipucu-cizgi.webp`, `ipucu-hurda.webp` (768×768): eski paralar, dere yatağındaki levha, camdaki yedi çizgi, dere yatağındaki 17.
- `yuz-17.webp`, `yuz-dere.webp` (768×768): iki yeni son. Aynadaki 17 yetişti; dolmuş köprüden uçtu.
- `on-17.webp` (512×512, saydam): aynada arkadan gelen dolmuş. Rakam ayna düzeltmesi `src/mirror.js` içinde yapılır.
- `levha-yol.webp` (640×640, saydam): iki boş yol levhası. Yer adlarını `src/scene.js` seçili dilde yazar.
- `para-10.webp`, `para-20.webp`, `para-eski.webp` (160×160, saydam): düz sikkeler, gerçek para tasarımı değil.
