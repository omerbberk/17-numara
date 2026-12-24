// The picture that gets shared after today's run or an endless night.
const SIZE = 1080;

function load(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = source;
  });
}

export async function drawCard({ cover, game, mode, score, note, stops }) {
  const image = await load(cover);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#070b08';
  ctx.fillRect(0, 0, SIZE, SIZE);
  const scale = Math.max(SIZE / image.width, SIZE / image.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, (SIZE - image.width * scale) * 0.62, (SIZE - image.height * scale) / 2, image.width * scale, image.height * scale);
  const shade = ctx.createLinearGradient(0, SIZE, 0, 0);
  for (const [at, color] of [[0, '#050806fa'], [0.42, '#050806d0'], [0.75, '#05080630'], [1, '#050806b0']]) shade.addColorStop(at, color);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const write = (text, y, font, color) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, 72, y, SIZE - 144);
  };
  ctx.textBaseline = 'alphabetic';
  write(mode, 112, '700 38px ui-monospace, Menlo, Consolas, monospace', '#c8ca83');
  write(score, 838, '700 172px Georgia, serif', '#f2dfb6');
  write(note, 906, '600 40px system-ui, sans-serif', '#d6d8b0');
  write(game, 1008, '700 52px Georgia, serif', '#ff8063');
  // One lamp for every stop survived.
  for (let index = 0; index < Math.min(stops, 44); index++) {
    ctx.fillStyle = index % 11 === 10 ? '#ff8063' : '#c4ce64';
    ctx.fillRect(74 + index % 22 * 42, 648 - Math.floor(index / 22) * 34, 28, 16);
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('card');
  return blob;
}
