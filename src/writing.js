import * as THREE from 'three';
import { seededRandom } from './stops.js';

// Finger strokes on a fogged window. Every letter is a set of lines on a 4 by 6 grid.
const strokes = {
  A: '0,6 2,0 4,6|0.8,4 3.2,4', B: '0,6 0,0 2.6,0 3.4,1 3.2,2.4 2,3 0,3|2,3 3.8,3.8 3.8,5.2 2.8,6 0,6',
  C: '3.8,1 2.8,0 1.2,0 0.2,1.4 0.2,4.6 1.2,6 2.8,6 3.8,5', D: '0,0 0,6 2.2,6 3.8,4.6 3.8,1.4 2.2,0 0,0',
  E: '3.6,0 0,0 0,6 3.6,6|0,3 2.8,3', F: '3.6,0 0,0 0,6|0,3 2.8,3',
  G: '3.8,1 2.8,0 1.2,0 0.2,1.4 0.2,4.6 1.2,6 2.8,6 3.8,5 3.8,3.2 2.4,3.2', H: '0,0 0,6|3.8,0 3.8,6|0,3 3.8,3',
  I: '1,0 1,6', J: '3,0 3,4.8 2,6 0.8,6 0,5', K: '0,0 0,6|3.6,0 0,3.4|1.2,2.6 3.8,6', L: '0,0 0,6 3.4,6',
  M: '0,6 0.2,0 2.2,3.6 4.2,0 4.4,6', N: '0,6 0,0 3.8,6 3.8,0', O: '2,0 0.6,0.8 0,3 0.6,5.2 2,6 3.4,5.2 4,3 3.4,0.8 2,0',
  P: '0,6 0,0 2.6,0 3.8,1 3.8,2.2 2.6,3.2 0,3.2', R: '0,6 0,0 2.6,0 3.8,1 3.8,2.2 2.6,3.2 0,3.2|1.8,3.2 3.8,6',
  S: '3.6,0.9 2.6,0 1.2,0 0.2,1 0.4,2.2 2,3 3.6,3.9 3.7,5.1 2.6,6 1,6 0,5.1', T: '0,0 4,0|2,0 2,6',
  U: '0,0 0,4.6 1.2,6 2.8,6 3.8,4.6 3.8,0', V: '0,0 2,6 4,0', W: '0,0 1.2,6 2.4,2 3.6,6 4.8,0', X: '0,0 3.8,6|3.8,0 0,6',
  Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 3.8,0 0,6 3.8,6'
};
const marks = {
  Ç: ['C', '2,6 2.2,7 1.4,7.6'], Ş: ['S', '2,6 2.2,7 1.4,7.6'], Ğ: ['G', '1,-1.5 2,-0.9 3,-1.5'],
  Ö: ['O', '1.1,-1.2 1.2,-1|2.9,-1.2 3,-1'], Ü: ['U', '1.1,-1.2 1.2,-1|2.9,-1.2 3,-1'], İ: ['I', '1,-1.3 1.1,-1.1']
};
const widths = { I: 2, İ: 2, M: 4.6, W: 4.8, J: 3 };

export function canWrite(text) {
  return [...text].every(letter => letter === ' ' || strokes[letter] || marks[letter]);
}

function letterLines(letter) {
  const [base, mark] = marks[letter] ?? [letter];
  return [strokes[base], mark].filter(Boolean).join('|').split('|').map(line => line.split(' ').map(point => point.split(',').map(Number)));
}

export function createWriting() {
  const [W, H] = [512, 256];
  const page = () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [W, H];
    return canvas.getContext('2d');
  };
  // Breath on the glass: a soft uneven patch, with enough grain to hide the steps between its shades.
  const random = seededRandom(4711);
  const blots = Array.from({ length: 34 }, () => [random() * W, random() * H, 26 + random() * 64, random() * 0.62 - 0.27]);
  const fog = page();
  const mist = fog.createImageData(W, H);
  for (let y = 0, at = 0; y < H; y++) {
    for (let x = 0; x < W; x++, at += 4) {
      const [across, down] = [Math.abs(x / W * 2 - 1), Math.abs(y / H * 2 - 1)];
      let thick = 0.72;
      for (const [bx, by, r, weight] of blots) thick += weight * Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (r * r));
      const reach = Math.max(0, 1 - (across ** 2.7 + down ** 2.7) * (1.16 - 1.1 * (thick - 0.72)));
      const alpha = Math.min(1, thick) * reach * reach * (3 - 2 * reach) * 0.62 + (random() - 0.5) * 0.045 * reach;
      mist.data.set([168, 186, 162, Math.max(0, alpha * 255)], at);
    }
  }
  fog.putImageData(mist, 0, 0);
  const ctx = page();
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  let key = '';
  let paths = [];
  let total = 0;
  let drips = [];
  let settled = false;

  function layOut(rows) {
    const wobble = seededRandom(rows.join().length * 97 + 5);
    const span = row => [...row].reduce((sum, letter) => sum + (letter === ' ' ? 2.6 : (widths[letter] ?? 4) + 1.5), -1.5);
    const size = Math.min(12.5, (W - 104) / Math.max(...rows.map(span)));
    paths = [];
    rows.forEach((row, line) => {
      let x = (W - span(row) * size) / 2;
      const top = H / 2 + (line - (rows.length - 1) / 2) * size * 9.2 - size * 3;
      for (const letter of row) {
        if (letter !== ' ') {
          const [tilt, lift] = [(wobble() - 0.5) * 0.12, (wobble() - 0.5) * size * 0.8];
          for (const points of letterLines(letter)) {
            paths.push(points.map(([a, b]) => [x + (a + b * tilt + (wobble() - 0.5) * 0.22) * size, top + lift + (b + (wobble() - 0.5) * 0.22) * size]));
          }
        }
        x += (letter === ' ' ? 2.6 : (widths[letter] ?? 4) + 1.5) * size;
      }
    });
    total = paths.length;
    drips = paths.filter(() => wobble() < 0.34).map(points => [...points.reduce((low, point) => point[1] > low[1] ? point : low), 14 + wobble() * 52]);
    return size;
  }

  let size = 12;
  return {
    texture,
    // `written` runs from 0 to 1 while the finger moves; the drips follow on their own.
    draw(rows, written, running) {
      const next = rows.join('/');
      if (next !== key) {
        key = next;
        settled = false;
        size = layOut(rows);
      }
      if (settled) return;
      settled = written >= 1 && running >= 1;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(fog.canvas, 0, 0);
      const trace = () => {
        ctx.beginPath();
        const until = written * total;
        paths.forEach((points, index) => {
          const part = Math.min(1, until - index);
          if (part <= 0) return;
          const reach = part * (points.length - 1);
          ctx.moveTo(...points[0]);
          for (let step = 1; step < points.length; step++) {
            const share = Math.min(1, reach - step + 1);
            if (share <= 0) break;
            const [from, to] = [points[step - 1], points[step]];
            ctx.lineTo(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share);
          }
        });
        ctx.stroke();
        for (const [x, y, length] of drips) {
          if (written < 1 || running <= 0) break;
          ctx.fillRect(x - 1.3, y, 2.6, length * running);
          ctx.beginPath();
          ctx.arc(x, y + length * running, 2.7, 0, 7);
          ctx.fill();
        }
      };
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.lineWidth = size * 1.32;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = ctx.fillStyle = '#000';
      trace();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = size * 1.05;
      ctx.strokeStyle = ctx.fillStyle = 'rgb(3 6 4 / 0.86)';
      trace();
      texture.needsUpdate = true;
    },
    dispose() { texture.dispose(); }
  };
}
