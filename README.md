# Son Dolmuş

**Oyna: https://son-dolmus.web.app** · tarayıcıda açılır, indirme ve üyelik yok

[![Son Dolmuş](public/art/kapak.webp)](https://son-dolmus.web.app)

Gece son seferin şoförüsün. İnsanları al, insan olmayanı alma. Aldıysan dikiz aynasından bul ve indir.

On dört gece, her gecede yeni bir kural: çalan zil, kardaki ayak izi, yolda duran biri, duran motor, yalan söyleyen telsiz. Yaratıklar bizim masallardan: gulyabani, karakoncolos, alkarısı, hortlak, itbarak, çarşamba karısı.

> Ani korku içerir. Kulaklıkla daha iyi. Oyun Türkçe ve İngilizce.

*A short browser horror game: you drive the last minibus of the night. Let the people in, keep the others out, and check the mirror. English is available from the EN button.*

![Aynada ensesi dönük bir yolcu](docs/ekran/ayna.jpg)

## Nasıl oynanır

- İnsanlar binince **KAPI** düğmesine veya **Boşluk** tuşuna bas. Arkadan gelen dışarıda kalsın.
- Sayaç aynadaki yolcu sayısıyla tutmuyorsa çökük mindere ve buğulu cama bak.
- Boş görünen dolu koltuğa veya ensesi dönük yolcuya dokun, insin.

## Geliştirme

Three.js ve Vite. Sunucu tarafı yok, ilerleme tarayıcıda saklanır.

```bash
npm install
npm run dev      # yerelde aç
npm test         # testler
npm run build    # dist/ dizinine derle
```

`?test=1&seed=123&stop=3` üçüncü duraktan sabit tohumla başlatır; `window.__game` test kancasıdır (`state()`, `seatPoint(i)`, `setSpeed(n)`, `pause()`, `resume()`).

Tasarım notları `docs/` içinde; `docs/tasarim.md` oyunun sonunu anlatır.
