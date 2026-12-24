# 3B dolmuş içi · dosya sözleşmesi

Üreten: `blender/dolmus_ic.py` → `public/models/dolmus-ic.glb`. Kullanan: `src/scene.js`, `src/mirror.js`.

- Birim metre, glTF ekseni (Y yukarı). Aracın burnu **-Z**, kapı **+X** tarafında. Zemin y=0. Şoförün gözü `Eye_Driver` boş düğümünde: yaklaşık (-0.45, 1.45, -1.55).
- İç ölçü: genişlik 1,9 m, tavan 1,85 m, uzunluk 4,6 m (z: -2,3 … +2,3).
- Işık dokuya pişirilmiştir (tek atlas, en çok 2048×2048, WebP veya JPEG). Oyunda `MeshBasicMaterial` ile çizilir, karartma `color` çarpanıyla yapılır. İkinci atlas yok.
- Toplam 60 bin üçgen ve 3 MB altı.

| Düğüm | Ne |
|---|---|
| `Cabin` | Gövde, taban, tavan, direkler, tutamaklar, pencereler arası |
| `Glass` | Yan camlar ve ön cam (saydam, ayrı malzeme `Glass`) |
| `Door_Front`, `Door_Rear` | Katlanır kapının iki kanadı, dönme noktası menteşede, kapalı hâlde. Üst yarıları cam: `Door_Front_Glass`, `Door_Rear_Glass` |
| `Seat_0` … `Seat_8` | Koltuklar. Sıra 0 en önde: `Seat_0` ve `Seat_1` solda, `Seat_2` sağda; sonra 3-4-5, 6-7-8. Dönme noktası minder ortasında, zeminde |
| `SeatSunk_0` … `SeatSunk_8` | Aynı koltuğun minderi çökmüş hâli, aynı konumda, oyunda gizli başlar |
| `Seat_Driver` | Şoför koltuğu, başlığıyla birlikte ayrı düğüm. Oyunda aynadan ve şoför gözünden gizlenir |
| `Dash` | Göğüs, gösterge, "KAPI" düğmesi yuvası |
| `Wheel` | Direksiyon, dönme noktası merkezde |
| `Mirror_Frame` | Dikiz aynası çerçevesi, aynası boş |
| `Bead` | Aynaya asılı nazar boncuğu, dönme noktası ipin üstünde |
| `Eye_Driver`, `Eye_Mirror`, `Door_Threshold` | Boş düğümler: şoför gözü, aynanın baktığı yer (öne yakın, arkaya bakar), eşik ortası |
