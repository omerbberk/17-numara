# Son Dolmuş

`npm run dev` ile yerel oyunu aç. `npm test` simülasyonu sınar, `npm run build` dağıtım dosyalarını `dist/` dizinine yazar.

İnsanlar binince **KAPI** düğmesine veya **Boşluk** tuşuna bas. Arkadan gelen yaratığı dışarıda bırak. Sayaç aynadaki yolcu sayısıyla tutmuyorsa çökük minder ve buğulu cama bak. Boş görünen dolu koltuğa veya ensesi dönük yolcuya dokun.

`?test=1&seed=123&stop=3` üçüncü duraktan sabit tohumla başlatır. `window.__game.state()` anlık durumu, `seatPoint(i)` koltuğun ekran koordinatını verir. `setSpeed(n)` oyun hızını değiştirir. `pause()` kareyi ve sesi dondurur, `resume()` sürdürür. `state().rows` aynada görünen her yolcunun koltuğunu, sırasını ve baş yüksekliğini (`headHeight`, CSS pikseli) verir. Durum ve koltuk dizinleri 0’dan başlar, adres çubuğundaki `stop` 1’den başlar.
