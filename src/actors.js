import * as THREE from 'three';
import { HUNTERS, seededRandom } from './stops.js';
import { TUNING } from './sim.js';
import { bendWalk, createWalk, headRoom, stopMotion, WALK_LENGTH } from './framing.js';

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
  const images = new Map();
  let active = true;
  function has(name) {
    return files.has(name + '.webp');
  }
  function url(name) {
    return import.meta.env.BASE_URL + 'art/' + name + '.webp';
  }
  function preload(name) {
    if (!has(name)) return null;
    if (!images.has(name)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = url(name);
      const ready = image.decode().then(() => image, () => null);
      images.set(name, { image, ready });
    }
    return images.get(name);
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
    preload, has,
    ready(name) {
      const image = images.get(name)?.image;
      return Boolean(image?.complete && image.naturalWidth);
    },
    texture(name, fallback = name) {
      const entry = preload(name);
      const source = entry?.image.complete && entry.image.naturalWidth ? entry.image :
        fallback ? drawn(fallback) : document.createElement('canvas');
      const texture = new THREE.CanvasTexture(source);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      if (entry && source !== entry.image) {
        void entry.ready.then(image => {
          if (!active || !image) return;
          texture.image = image;
          texture.needsUpdate = true;
        });
      }
      return texture;
    },
    imageSource(name) {
      if (has(name)) return url(name);
      if (!fallbackUrls.has(name)) fallbackUrls.set(name, drawn(name).toDataURL());
      return fallbackUrls.get(name);
    },
    clear() {
      active = false;
      images.clear();
      cache.clear();
      fallbackUrls.clear();
    }
  };
}

export function createActors(scene, art) {
  const maps = new Map();
  const shadow = document.createElement('canvas');
  shadow.width = 64;
  shadow.height = 24;
  const ctx = shadow.getContext('2d');
  ctx.scale(1, 0.375);
  const contact = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
  contact.addColorStop(0, '#040806c9');
  contact.addColorStop(1, '#04080600');
  ctx.fillStyle = contact;
  ctx.fillRect(0, 0, 64, 64);
  const shadowMap = new THREE.CanvasTexture(shadow);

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

  const slots = Array.from({ length: 7 }, () => {
    const person = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.07 }));
    person.center.set(0.5, 0.021);
    const shade = new THREE.Sprite(new THREE.SpriteMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
    const reflection = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    reflection.center.set(0.5, 0.02);
    reflection.material.rotation = Math.PI;
    reflection.material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float foot = 1.0 - clamp(vMapUv.y, 0.0, 1.0);
        diffuseColor.a *= foot * foot;
      `);
    };
    // Float wet reflections underneath the opaque silhouettes.
    shade.renderOrder = -2;
    reflection.renderOrder = -1;
    for (const sprite of [person, shade, reflection]) {
      sprite.visible = false;
      scene.add(sprite);
    }
    return { person, shade, reflection };
  });
  const ground = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const eye = new THREE.Vector3();

  function pose(actor, time) {
    const monster = actor.kind === 'hunter';
    if (!monster) return { frame: Math.floor(time * (actor.art === 'yasli' ? 2.8 : 4.7)) % 2, distance: actor.distance, mobile: true };
    const sample = Math.floor(time * TUNING.stalkFps);
    const uneven = sample - [0, 1, 2, 0, 1, 0, 1, 2, 3, 0, 1][sample % 11];
    const lag = (sample - uneven) / TUNING.stalkFps;
    let distance = actor.distance + lag * 0.23;
    if (actor.distance > 0.10 && actor.distance < 0.57) {
      const hold = actor.art === 'alkarisi' ? 0.36 : 0.24;
      distance = Math.ceil(distance / hold) * hold;
    }
    return { frame: actor.art === 'alkarisi' ? 0 : uneven % 2, distance: Math.min(1, distance), mobile: false };
  }

  function show(slot, actor, placement, camera, minTop, walk) {
    const { x, depth, base, time, light, opacity, frame, bob, walking, artName = actor.art } = placement;
    ground.copy(base.threshold).addScaledVector(base.side, x).addScaledVector(base.out, depth);
    ground.y -= 0.16;
    projected.copy(ground).project(camera);
    eye.copy(ground).applyMatrix4(camera.matrixWorldInverse);
    let scale = 1;
    if (walk) {
      scale = bendWalk(walk, -eye.z, projected);
      ground.copy(projected).unproject(camera);
    }
    const capacity = headRoom(camera, -eye.z, projected.y, minTop);
    const normalHeight = actor.art === 'gulyabani' ? 2.34 : actor.art === 'karakoncolos' ? 1.25 : 1.76;
    const height = Math.min(normalHeight * scale, capacity);
    if (height < 0.05) {
      slot.person.visible = slot.shade.visible = slot.reflection.visible = false;
      return;
    }
    const width = height * (actor.art === 'karakoncolos' ? 0.67 : 0.5);
    const map = frameMap(artName, frame);
    const material = slot.person.material;
    if (material.map !== map) {
      material.map = map;
      slot.reflection.material.map = map;
      material.needsUpdate = true;
      slot.reflection.material.needsUpdate = true;
    }
    material.opacity = opacity;
    material.color.setRGB(light * 0.89, light, light * 0.87);
    slot.person.scale.set(width, height, 1);
    slot.person.position.copy(ground);
    slot.person.position.y += walking ? Math.abs(Math.sin(time * Math.PI * 4.4)) * bob : 0;
    slot.person.visible = true;
    slot.shade.position.copy(ground).addScaledVector(base.out, 0.065);
    slot.shade.scale.set(width * 0.76, height * 0.12, 1);
    slot.shade.material.opacity = opacity * 0.76;
    slot.shade.visible = true;
    slot.reflection.position.copy(ground).addScaledVector(base.out, 0.09);
    slot.reflection.scale.set(width * 0.92, height * 0.32, 1);
    slot.reflection.material.opacity = opacity * light * 0.18;
    slot.reflection.material.color.setHex(0x9fa991);
    slot.reflection.visible = true;
  }

  return {
    update(view, base, camera, minTop, lamp, reduced, stop, aperture) {
      let index = 0;
      const { reveal, shift } = stopMotion(view);
      const painted = createWalk(camera, base, stop, aperture, shift);
      const walk = view.phase === 'road' ? null : painted;
      // Figures met on the road stand on the same low ground, never on the horizon.
      const roadside = createWalk(camera, base, stop, aperture);
      for (const actor of view.outside) {
        if (actor.kind === 'hunter' && view.glassHit >= 0) continue;
        const time = view.time + actor.index * 0.14;
        const stalk = pose(actor, time);
        const shut = view.phase === 'closing' || view.phase === 'road';
        const atWindow = shut && actor.near;
        // Riders left out of reach stay on the pavement and slip away with the stop.
        if (view.phase === 'road' && !actor.near && reveal <= 0) continue;
        const depart = view.phase === 'road' && atWindow ? Math.max(0, view.seconds - 0.9) * 5.5 : 0;
        const intercept = !atWindow ? 0 : view.phase === 'road' ? 1 :
          Math.min(1, view.seconds / TUNING.windowHit) ** 4;
        const lane = (actor.index % 3 - 1) * 0.47 + Math.floor(actor.index / 3) * 0.19;
        const distance = stalk.distance * (1 - intercept);
        const hunter = actor.kind === 'hunter';
        const light = hunter ? 0.72 * (0.32 + 0.85 * (1 - distance)) : 0.93 * (0.56 + 0.61 * (1 - distance));
        const arrive = hunter ? Math.min(1, (1 - distance) * 4) : view.phase === 'opening' ? view.door : 1;
        show(slots[index++], actor, {
          x: lane * (0.60 + 0.4 * distance) + intercept * 0.05 + depart * 0.42 - actor.entry * 0.10,
          depth: 0.16 + distance * WALK_LENGTH + depart - actor.entry * 0.11,
          base, time, light, opacity: arrive * (atWindow ? Math.max(0, 1 - depart * 0.18) : reveal),
          frame: view.phase === 'open' || hunter ? stalk.frame : 0,
          bob: reduced ? 0 : 0.039, walking: stalk.mobile && view.phase === 'open'
        }, camera, minTop, atWindow ? walk : painted);
      }
      for (const rider of view.ejections) {
        if (rider.age > TUNING.ejectionVisible || index === slots.length) continue;
        show(slots[index++], rider, {
          x: 0.10 + rider.age * 0.75, depth: 0.32 + rider.age * 3.0,
          base, time: view.time, light: rider.kind === 'human' ? 0.82 : 0.36,
          opacity: 1 - rider.age / TUNING.ejectionVisible, frame: 0, bob: 0, walking: false
        }, camera, minTop, roadside);
      }
      for (const rider of view.departures) {
        if (index === slots.length) break;
        const elapsed = rider.last
          ? Math.min(rider.age, TUNING.dawnGlance) + Math.max(0, rider.age - TUNING.dawnGlanceEnd)
          : rider.age;
        const back = 'arka-' + rider.art;
        const artName = !rider.glancing && art.ready(back) ? back : rider.art;
        show(slots[index++], rider, {
          x: 0.035 + elapsed * 0.20, depth: 0.25 + elapsed * 2.0,
          base, time: rider.age, light: 1.33 - elapsed * 0.12,
          opacity: 1 - THREE.MathUtils.smoothstep(rider.age, TUNING.dawnWalk - 0.5, TUNING.dawnWalk),
          frame: rider.glancing ? 0 : Math.floor(elapsed * 4.5) % 2,
          bob: reduced || rider.glancing ? 0 : 0.035, walking: !rider.glancing, artName
        }, camera, minTop, walk);
      }
      if (view.omen === 'figure' && index < slots.length) {
        const secondLamp = view.omenTime > 1.17;
        const pulse = Math.sin(Math.PI * Math.min(1, (view.omenTime % 1.17) / 1.17)) ** 4;
        show(slots[index++], { art: 'bekci' }, {
          x: secondLamp ? 0.21 : -0.52, depth: secondLamp ? 2.05 : 4.8,
          base, time: view.time, light: 0.72 + 0.64 * lamp, opacity: pulse * 0.94,
          frame: 0, bob: 0, walking: false
        }, camera, minTop, roadside);
      }
      for (; index < slots.length; index++) {
        const { person, shade, reflection } = slots[index];
        person.visible = shade.visible = reflection.visible = false;
      }
    },
    dispose() {
      for (const texture of maps.values()) texture.dispose();
      for (const { person, shade, reflection } of slots) {
        person.material.dispose();
        shade.material.dispose();
        reflection.material.dispose();
      }
      shadowMap.dispose();
    }
  };
}
