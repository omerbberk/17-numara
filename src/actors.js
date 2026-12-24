import * as THREE from 'three';
import { HUNTERS, seededRandom } from './stops.js';
import { TUNING } from './sim.js';

const palette = {
  kadin: ['#826b60', '#564039', '#c1a58a'],
  isci: ['#665d49', '#393c32', '#b79a7d'],
  yasli: ['#8a8173', '#3d3931', '#c3a990'],
  ogrenci: ['#797a69', '#464b44', '#b59278'],
  hemsire: ['#888f7e', '#414c42', '#d5b199'],
  bekci: ['#596777', '#252f3d', '#ae8c73'],
  gulyabani: ['#5b5044', '#211e1c', '#776a59'],
  karakoncolos: ['#3a494c', '#151a1b', '#5f6b62'],
  alkarisi: ['#75443e', '#331c21', '#b7ac9a']
};

function path(ctx, color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function ellipse(ctx, color, x, y, rx, ry) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function portrait(ctx, art, frame, reverse) {
  const [light, coat, skin] = palette[art];
  const monster = HUNTERS.includes(art);
  const width = art === 'karakoncolos' ? 43 : 30;
  const bob = frame ? -2 : 0;
  const foot = frame ? 8 : -8;
  ctx.save();
  ctx.translate(96, bob);
  path(ctx, '#252827', [[-24, 190], [24, 190], [24 + foot, 354], [8 + foot, 365],
    [0, 254], [-10 - foot, 369], [-28 - foot, 357]]);
  path(ctx, '#191c1c', [[-28 - foot, 347], [-10 - foot, 351], [-7 - foot, 374], [-41 - foot, 374]]);
  path(ctx, '#191c1c', [[8 + foot, 350], [23 + foot, 342], [34 + foot, 371], [4 + foot, 371]]);
  path(ctx, coat, [[-width, 105], [-16, 83], [17, 83], [width, 104], [width + 16, monster ? 260 : 209],
    [width + 4, monster ? 278 : 219], [width - 3, 169], [width + 5, art === 'alkarisi' ? 357 : 254],
    [-width - 6, art === 'alkarisi' ? 350 : 248], [-width + 4, 168], [-width - 7, monster ? 276 : 219],
    [-width - 20, monster ? 265 : 206]]);
  path(ctx, light, [[-width, 108], [-14, 89], [12, 89], [width, 105], [width - 8, 139],
    [16, 137], [25, 230], [-24, 243], [-22, 141], [-width - 9, 187]]);
  path(ctx, coat, [[-9, 87], [10, 85], [7, 240], [0, 243]]);
  ellipse(ctx, coat, 0, 60, monster ? 26 : 25, 35);
  ellipse(ctx, skin, 0, 69, 19, monster ? 33 : 26);
  if (reverse) {
    ellipse(ctx, '#37312b', 0, 53, 23, 26);
    path(ctx, '#494138', [[-17, 54], [20, 49], [17, 81], [5, 87], [-12, 80]]);
  } else {
    path(ctx, '#36332d', [[-23, 58], [-24, 42], [-14, 26], [10, 25], [23, 42],
      [21, 60], [13, 49], [-6, 51], [-19, 63]]);
    ellipse(ctx, monster ? '#e1c584' : '#332a23', -8, 65, monster ? 4 : 3, 2);
    ellipse(ctx, monster ? '#e1c584' : '#332a23', 8, 65, monster ? 4 : 3, 2);
    path(ctx, monster ? '#221c1a' : '#8d6b56', [[-7, 80], [8, 79], [4, 85], [-4, 86]]);
  }
  if (art === 'gulyabani') path(ctx, '#35302b', [[-23, 70], [-13, 88], [9, 90], [24, 68], [17, 131], [2, 158], [-18, 128]]);
  if (art === 'alkarisi') path(ctx, '#2c2221', [[-23, 41], [-14, 48], [-11, 96], [-23, 153], [-32, 146]]);
  if (art === 'yasli' || art === 'bekci') path(ctx, coat, [[-26, 50], [-19, 32], [14, 30], [25, 48], [32, 52], [-28, 58]]);
  if (!reverse && art === 'yasli') path(ctx, '#927866', [[37, 205], [50, 211], [46, 366], [41, 368], [44, 218]]);
  if (!reverse && art === 'kadin') path(ctx, '#ab9d80', [[-43, 216], [-34, 221], [-29, 273], [-67, 278], [-58, 235], [-47, 224]]);
  if (!reverse && art === 'isci') path(ctx, '#463f34', [[35, 221], [60, 226], [62, 253], [34, 253]]);
  ctx.restore();
}

function walker(ctx, name) {
  if (name.startsWith('ters-')) {
    ctx.scale(2, 2);
    ctx.translate(0, -22);
    portrait(ctx, name.slice(5), 0, true);
    return;
  }
  ctx.scale(2, 2);
  portrait(ctx, name, 0, false);
  ctx.translate(192, 0);
  portrait(ctx, name, 1, false);
}

function hand(ctx) {
  ctx.scale(1.5, 1.5);
  const skin = ctx.createLinearGradient(0, 80, 0, 300);
  skin.addColorStop(0, '#b3997c');
  skin.addColorStop(0.52, '#80614c');
  skin.addColorStop(1, '#32251f');
  path(ctx, '#241e1c', [[512, 203], [393, 178], [319, 194], [237, 256], [343, 310], [512, 341]]);
  path(ctx, skin, [[478, 218], [365, 196], [304, 143], [226, 133], [131, 110],
    [80, 75], [59, 73], [53, 84], [84, 117], [150, 153], [64, 128], [20, 110], [9, 114],
    [18, 129], [63, 157], [138, 189], [52, 173], [20, 158], [11, 164], [22, 181], [101, 217],
    [171, 244], [252, 267], [317, 261], [374, 289], [474, 324]]);
  path(ctx, '#8d7058', [[176, 207], [220, 173], [286, 164], [331, 174], [336, 190], [305, 195], [270, 198],
    [231, 233], [208, 241]]);
  for (const [x, y] of [[180, 164], [209, 186]]) {
    ellipse(ctx, '#3a3329', x, y + 3, 23, 13);
    ellipse(ctx, '#a59974', x, y, 23, 12);
    ellipse(ctx, '#6c614c', x, y, 17, 8);
    ellipse(ctx, '#afa17e', x, y - 1, 13, 6);
  }
}

function face(ctx, art) {
  ctx.scale(2, 2);
  const skin = art === 'yok' ? '#9d9080' : palette[art][2];
  ctx.fillStyle = '#080909';
  ctx.fillRect(0, 0, 384, 384);
  const light = ctx.createRadialGradient(150, 142, 16, 185, 185, 198);
  light.addColorStop(0, skin);
  light.addColorStop(0.57, '#504339');
  light.addColorStop(1, '#080909');
  ellipse(ctx, light, 185, 183, 151, 187);
  if (art !== 'yok') {
    path(ctx, '#181615', [[46, 185], [64, 138], [144, 156], [151, 178], [120, 192], [74, 186]]);
    path(ctx, '#181615', [[228, 161], [305, 141], [329, 178], [283, 191], [236, 184]]);
    ellipse(ctx, '#c4b495', 119, 174, 7, 6);
    ellipse(ctx, '#c4b495', 257, 174, 6, 5);
    path(ctx, '#201a17', [[117, 281], [170, 259], [192, 267], [230, 256], [271, 274], [236, 309], [165, 311]]);
  }
}

function backdrop(ctx, name) {
  const random = seededRandom(name.charCodeAt(6) * 413);
  const dawn = name === 'durak-son';
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, dawn ? '#67667a' : '#111c21');
  sky.addColorStop(0.46, dawn ? '#c38b61' : '#394843');
  sky.addColorStop(1, '#141c1b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);
  const site = name.slice(6);
  for (let i = 0; i < 34; i++) {
    const x = random() * 1280;
    const height = 15 + random() * 138;
    const width = 14 + random() * 124;
    const base = 351 + random() * 28;
    if (site === 'mezarlik') {
      path(ctx, '#263432', [[x, base], [x + 4, base - height * 2], [x + 13, base - height],
        [x + 27, base]]);
      ellipse(ctx, '#35423b', x + 24, base - 10, 12, 17);
    } else if (site !== 'sahil' || x > 850) {
      path(ctx, '#263330', [[x, base], [x, base - height], [x + width * 0.6, base - height - 21],
        [x + width, base - height + 4], [x + width, base]]);
      if (i % 3 === 0) {
        ctx.fillStyle = dawn ? '#eeb976' : '#786a43';
        ctx.fillRect(x + width / 2, base - height + 19, 10, 13);
      }
    }
  }
  if (site === 'kopru') {
    path(ctx, '#192625', [[0, 18], [1280, 6], [1280, 108], [0, 230]]);
    path(ctx, '#25302d', [[930, 90], [1080, 90], [1130, 474], [905, 482]]);
  }
  if (site === 'fabrika') {
    path(ctx, '#25302d', [[180, 345], [180, 178], [204, 178], [204, 346]]);
    path(ctx, '#293630', [[260, 345], [270, 127], [298, 127], [308, 345]]);
  }
  if (site === 'sahil') {
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = '#5d5d48';
      ctx.fillRect(random() * 810, 346 + random() * 72, 2 + random() * 50, 2);
    }
  }
  if (dawn) {
    path(ctx, '#343838', [[720, 437], [720, 226], [1125, 226], [1125, 459]]);
    path(ctx, '#ebb375', [[776, 284], [1070, 284], [1070, 400], [776, 400]]);
    path(ctx, '#7f5945', [[720, 262], [1125, 262], [1179, 287], [696, 287]]);
  }
  for (const [x, y] of [[320, 272], [985, 244]]) {
    const halo = ctx.createRadialGradient(x, y, 0, x, y, 105);
    halo.addColorStop(0, '#efa95065');
    halo.addColorStop(1, '#efa95000');
    ellipse(ctx, halo, x, y, 105, 105);
    ctx.fillStyle = '#3b3d31';
    ctx.fillRect(x + 8, y, 5, 424 - y);
    ellipse(ctx, '#d59c58', x, y, 10, 4);
  }
  for (let i = 0; i < 6600; i++) {
    ctx.fillStyle = i % 2 ? '#11191429' : '#d3be9b14';
    ctx.fillRect(random() * 1280, random() * 720, 2 + random() * 7, 1);
  }
}

function cover(ctx) {
  backdrop(ctx, 'durak-garaj');
  path(ctx, '#101615', [[0, 0], [268, 0], [346, 173], [317, 597], [563, 720], [0, 720]]);
  path(ctx, '#161c1a', [[925, 0], [1280, 0], [1280, 720], [1090, 720], [898, 521]]);
  path(ctx, '#222522', [[0, 504], [300, 491], [565, 666], [1280, 575], [1280, 720], [0, 720]]);
  path(ctx, '#9b8053', [[0, 510], [300, 502], [565, 677], [1280, 583], [1280, 592], [565, 685], [300, 510], [0, 520]]);
  ctx.save();
  ctx.translate(766, 430);
  ctx.scale(0.8, 0.74);
  hand(ctx);
  ctx.restore();
}

export function createArt() {
  const files = new Set(JSON.parse(document.querySelector('#art-catalog')?.textContent ?? '[]'));
  const cache = new Map();
  const fallbackUrls = new Map();
  function has(name) {
    return files.has(name + '.webp');
  }
  function url(name) {
    return import.meta.env.BASE_URL + 'art/' + name + '.webp';
  }
  function drawn(name) {
    if (!cache.has(name)) {
      const canvas = document.createElement('canvas');
      const dimensions = name.startsWith('durak-') || name === 'kapak' ? [1280, 720] :
        name === 'el-para' ? [768, 512] : name.startsWith('yuz-') ? [768, 768] :
          name.startsWith('ters-') ? [384, 384] : [768, 768];
      [canvas.width, canvas.height] = dimensions;
      const ctx = canvas.getContext('2d');
      if (name.startsWith('durak-')) backdrop(ctx, name);
      else if (name === 'kapak') cover(ctx);
      else if (name.startsWith('yuz-')) face(ctx, name.slice(4));
      else if (name === 'el-para') hand(ctx);
      else walker(ctx, name);
      cache.set(name, canvas);
    }
    return cache.get(name);
  }

  return {
    texture(name) {
      const texture = new THREE.CanvasTexture(drawn(name));
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      if (has(name)) {
        const image = new Image();
        image.onload = () => {
          texture.image = image;
          texture.needsUpdate = true;
        };
        image.src = url(name);
      }
      return texture;
    },
    imageSource(name) {
      if (has(name)) return url(name);
      if (!fallbackUrls.has(name)) fallbackUrls.set(name, drawn(name).toDataURL());
      return fallbackUrls.get(name);
    },
    clear() {
      cache.clear();
      fallbackUrls.clear();
    }
  };
}

export function createActors(scene, art) {
  const maps = new Map();
  function frameMap(name, frame) {
    const key = name + frame;
    if (!maps.has(key)) {
      const texture = art.texture(name);
      texture.repeat.x = 0.5;
      texture.offset.x = frame * 0.5;
      maps.set(key, texture);
    }
    return maps.get(key);
  }
  const sprites = Array.from({ length: 6 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.04 }));
    sprite.center.set(0.5, 0.02);
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });
  const colors = new THREE.Color();

  function show(sprite, actor, x, y, z, time, light, opacity = 1, walking = true) {
    const step = time * (actor.art === 'yasli' ? 2.8 : 4.7);
    sprite.material.map = frameMap(actor.art, walking ? Math.floor(step) % 2 : 0);
    sprite.material.needsUpdate ||= !sprite.visible;
    sprite.material.opacity = opacity;
    sprite.material.color.copy(colors.setScalar(light));
    const height = actor.art === 'gulyabani' ? 2.45 : actor.art === 'karakoncolos' ? 2.04 : 1.76;
    sprite.scale.set(height * 0.5, height, 1);
    sprite.position.set(x, y + (walking ? Math.abs(Math.sin(step * Math.PI)) * 0.042 : 0), z);
    sprite.visible = true;
  }

  return {
    update(view) {
      let index = 0;
      for (const actor of view.outside) {
        const distance = actor.distance;
        const atWindow = view.phase === 'closing' || view.phase === 'road';
        const depart = view.phase === 'road' ? Math.min(10, view.seconds * 4.8) : 0;
        const intercept = view.phase === 'road' ? 1 : atWindow ? Math.min(1, view.seconds / TUNING.windowHit) : 0;
        const lane = (actor.index % 3 - 1) * 0.64 + Math.floor(actor.index / 3) * 0.3;
        const windowDistance = distance * (1 - intercept);
        const z = -2.18 - windowDistance * 12.4 - depart + actor.entry * 0.23;
        const x = 0.42 + lane * (0.5 + 0.5 * windowDistance) + intercept * 0.46 + depart * 0.24 - actor.entry * 0.24;
        show(sprites[index++], actor, x, -0.51, z, view.time + actor.index * 0.14,
          0.34 + (1 - windowDistance) * 0.66,
          Math.min(1, (1 - windowDistance) * 3.1) * (1 - depart * 0.085), !atWindow);
      }
      for (const rider of view.ejections) {
        if (rider.age > TUNING.ejectionVisible || index === sprites.length) continue;
        show(sprites[index++], rider, 0.7 + rider.age * 0.55, -0.51, -2.8 - rider.age * 4.2,
          view.time, rider.kind === 'human' ? 0.84 : 0.36, 1 - rider.age / TUNING.ejectionVisible, view.phase === 'dawn');
      }
      for (; index < sprites.length; index++) sprites[index].visible = false;
    },
    dispose() {
      for (const texture of maps.values()) texture.dispose();
      for (const sprite of sprites) sprite.material.dispose();
    }
  };
}
