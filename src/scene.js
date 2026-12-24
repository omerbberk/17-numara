import * as THREE from 'three';
import { createActors } from './actors.js';
import { createMirror, mirrorHeadRows } from './mirror.js';
import { disposeCabin, hideDriverSeat, inspectCabin, loadCabin, prepareCabin, seatNames, tintCabin, warmDoorway } from './cabin.js';
import { createLook, createSurfaceMaps } from './look.js';
import { LOCATIONS, seededRandom } from './stops.js';
import { canvasResolution, doorAperture, faceRoad, frameDoor, noseDrop, ROAD_DROP } from './framing.js';
import { createWriting } from './writing.js';
import { TUNING } from './sim.js';

export function createScene(canvas, mirrorFrame, art) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;

  const world = new THREE.Scene();
  const fallback = new THREE.Group();
  world.add(fallback);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.045, 72);
  const ambient = new THREE.HemisphereLight(0xb7bb91, 0x53645a, 1.6);
  const street = new THREE.PointLight(0xd4db8f, 10, 16, 1.7);
  const dashLamp = new THREE.PointLight(0x9aa77d, 1.8, 5, 2);
  dashLamp.position.set(-1, 0.65, -1.1);
  world.add(ambient, street, dashLamp);
  const { surface: surfaceMap, print: residueMap } = createSurfaceMaps();
  const look = createLook(renderer);
  const materials = {
    shell: new THREE.MeshStandardMaterial({ color: 0x333c35, roughness: 0.74 }),
    edge: new THREE.MeshStandardMaterial({ color: 0x777a61, roughness: 0.46, metalness: 0.16 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x181c19, roughness: 0.85 }),
    dash: new THREE.MeshStandardMaterial({ color: 0x313e33, roughness: 0.72 }),
    vinyl: new THREE.MeshStandardMaterial({ color: 0x414933, roughness: 0.66 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6f7065, roughness: 0.24, metalness: 0.32 }),
  };
  for (const material of Object.values(materials)) material.map = surfaceMap;
  const cube = new THREE.BoxGeometry();
  function block(parent, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  // The opening is fixed in the cabin, with roadside props behind its threshold.
  for (const side of [-1, 1]) {
    const x = 0.52 + 1.14 * side;
    block(fallback, materials.shell, x, 0.71, -1.94, 0.16, 2.45, 0.18);
    block(fallback, materials.edge, x - side * 0.071, 0.69, -1.825, 0.025, 2.36, 0.025);
    block(fallback, materials.rubber, x - side * 0.088, 0.65, -1.9, 0.042, 2.3, 0.06);
  }
  block(fallback, materials.shell, 0.52, 1.94, -1.94, 2.45, 0.23, 0.22);
  block(fallback, materials.edge, 0.52, 1.835, -1.82, 2.32, 0.03, 0.045);
  block(fallback, materials.shell, 0.52, -0.55, -1.95, 2.32, 0.21, 0.34);
  for (let i = 0; i < 5; i++) {
    block(fallback, materials.edge, 0.52, -0.441, -2.1 + i * 0.053, 2.2, 0.014, 0.018);
  }
  block(fallback, materials.shell, 2.45, 0.7, -1.92, 1.5, 2.65, 0.21);
  block(fallback, materials.rubber, 1.95, 0.72, -1.798, 0.3, 2.18, 0.08);
  block(fallback, materials.vinyl, 1.78, -0.17, -1.36, 0.55, 0.48, 0.35);
  block(fallback, materials.dash, -1.94, -0.16, -1.21, 2.65, 0.58, 0.75).rotation.z = -0.095;
  block(fallback, materials.vinyl, -1.85, 0.11, -1.235, 2.72, 0.092, 0.67).rotation.z = -0.095;
  block(fallback, materials.edge, -1.7, 0.013, -0.845, 2.54, 0.022, 0.022).rotation.z = -0.095;
  block(fallback, materials.rubber, -0.92, -0.145, -0.83, 0.67, 0.24, 0.042);
  for (let i = 0; i < 11; i++) {
    block(fallback, materials.steel, -1.19 + i * 0.048, -0.12, -0.799, 0.015, 0.061, 0.027);
  }
  const radioGlow = new THREE.MeshBasicMaterial({ color: 0xb28450 });
  block(fallback, radioGlow, -0.90, -0.204, -0.798, 0.22, 0.018, 0.018);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 8, 38), materials.rubber);
  wheel.position.set(-1.25, 0.26, -1.025);
  wheel.rotation.set(0.4, -0.33, 0.12);
  fallback.add(wheel);
  block(wheel, materials.rubber, 0, 0, 0, 0.64, 0.073, 0.05);
  block(wheel, materials.dash, 0, 0, 0.017, 0.18, 0.15, 0.04);
  block(fallback, materials.shell, -3.0, 0.95, -1.94, 0.26, 2.43, 0.24);
  block(fallback, materials.rubber, -0.1, 2.15, -1.85, 6.4, 0.31, 0.47);
  for (let i = 0; i < 62; i++) {
    const length = 0.07 + (i % 3) * 0.017;
    block(fallback, i % 4 === 0 ? materials.edge : materials.dash,
      -3 + i * 0.098, 2.01 - length / 2, -1.69, 0.025, length, 0.029);
  }

  block(fallback, materials.rubber, -0.96, -0.57, -1.25, 3.38, 0.32, 1.19);
  block(fallback, materials.shell, -2.04, 1.97, -1.89, 2.9, 0.18, 0.31);
  const glass = new THREE.MeshStandardMaterial({
    color: 0x536d65, roughness: 0.32, transparent: true, opacity: 0.27, depthWrite: false
  });
  const doors = [];
  for (const side of [-1, 1]) {
    const hinge = new THREE.Group();
    const fold = new THREE.Group();
    hinge.position.set(0.52 + side * 1.065, -0.44, -1.925);
    fold.position.x = -side * 0.53;
    hinge.add(fold);
    fallback.add(hinge);
    for (const panel of [hinge, fold]) {
      const x = -side * 0.265;
      block(panel, materials.shell, x, 0.36, 0, 0.52, 0.72, 0.07);
      block(panel, glass, x, 1.46, 0, 0.48, 1.49, 0.021);
      for (const edge of [-0.258, 0.258]) {
        block(panel, materials.edge, x + edge, 1.13, 0, 0.038, 2.26, 0.072);
      }
      block(panel, materials.rubber, x, 2.235, 0, 0.51, 0.05, 0.08);
      block(panel, materials.edge, x, 0.755, 0.01, 0.49, 0.065, 0.08);
      block(panel, materials.steel, x, 0.27, 0.043, 0.43, 0.022, 0.018);
    }
    doors.push({ hinge, fold, side });
  }

  const charm = new THREE.Group();
  charm.position.set(-0.66, 1.79, -1.52);
  block(charm, materials.edge, 0, -0.1, 0, 0.014, 0.22, 0.014);
  for (const [radius, color, z] of [[0.098, 0x365776, 0], [0.066, 0xd0bb86, 0.018],
    [0.037, 0x60909c, 0.025], [0.018, 0x182525, 0.031]]) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12),
      new THREE.MeshStandardMaterial({ color, roughness: 0.24 }));
    bead.position.set(0, -0.245, z);
    bead.scale.z = 0.27;
    charm.add(bead);
  }
  fallback.add(charm);


  const fallbackFrame = {
    threshold: new THREE.Vector3(0.52, -0.44, -1.94),
    driver: new THREE.Vector3(-0.39, 1.29, 0.25),
    out: new THREE.Vector3(0, 0, -1),
    side: new THREE.Vector3(1, 0, 0)
  };
  let frame = fallbackFrame;
  let model;
  let modelNodes;
  let baked;
  let dawnSpill;
  let disposed = false;
  const doorAngles = [];
  const beadBase = new THREE.Quaternion();
  const rotation = new THREE.Quaternion();
  const forward = new THREE.Vector3(0, 0, 1);

  const glassEffects = new THREE.Group();
  world.add(glassEffects);
  const glassGeometry = new THREE.PlaneGeometry(1, 1);
  const residueMaterial = new THREE.MeshBasicMaterial({
    map: residueMap, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
  });
  const windMaterial = residueMaterial.clone();
  const contactMaterial = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide
  });
  // Dissolve the lower edge of the portrait before the door panel can reveal it.
  contactMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      diffuseColor.a *= smoothstep(0.05, 0.27, vMapUv.y);
    `);
  };
  const contact = new THREE.Mesh(glassGeometry, contactMaterial);
  contact.renderOrder = -1;
  contact.visible = false;
  const contactMaps = new Map();
  let wetPrint;
  let fingerMap;
  const residue = new THREE.Mesh(glassGeometry, residueMaterial);
  const windshield = new THREE.Mesh(glassGeometry, windMaterial);
  // Fingers hook around the leaf while something pries the door on the road.
  const fingerMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const fingers = new THREE.Mesh(glassGeometry, fingerMaterial);
  fingers.visible = false;
  fingers.renderOrder = 3;
  glassEffects.add(contact, residue, windshield, fingers);
  const writing = createWriting();
  const noteMaterial = new THREE.MeshBasicMaterial({ map: writing.texture, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const note = new THREE.Mesh(glassGeometry, noteMaterial);
  note.visible = false;
  note.renderOrder = 2;
  glassEffects.add(note);
  let words = { note: () => [], roads: {} };

  // The blank sign gets the names of the two roads painted on when it is needed.
  const signCanvas = document.createElement('canvas');
  signCanvas.width = signCanvas.height = 640;
  const signMap = new THREE.CanvasTexture(signCanvas);
  signMap.colorSpace = THREE.SRGBColorSpace;
  signMap.generateMipmaps = false;
  signMap.minFilter = THREE.LinearFilter;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signMap, transparent: true, depthWrite: false }));
  sign.center.set(0.5, 0);
  sign.visible = false;
  world.add(sign);
  let signKey = '';

  function paintSign(left) {
    const key = left + words.roads.bridge;
    if (signKey === key) return;
    const entry = art.preload('levha-yol');
    if (entry && !art.ready('levha-yol')) return;
    signKey = key;
    const ctx = signCanvas.getContext('2d');
    ctx.clearRect(0, 0, 640, 640);
    if (entry) ctx.drawImage(entry.image, 0, 0, 640, 640);
    ctx.fillStyle = '#161b13';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 47px "Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif';
    for (const [road, x, y, tilt] of [[left, 262, 200, 0.02], [left === 'bridge' ? 'long' : 'bridge', 379, 293, -0.03]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.fillText(words.roads[road].toLocaleUpperCase(document.documentElement.lang), 0, 0, 236);
      ctx.restore();
    }
    signMap.needsUpdate = true;
  }

  function updateSign(view) {
    const { fork } = view;
    sign.visible = Boolean(fork && fork.turn > 0.45);
    if (!sign.visible) return;
    paintSign(fork.left);
    // Once the road is chosen it slides out of the lights on the other side.
    const distance = Math.max(4.6, 21.5 - fork.time * 3.9 - fork.after * 11);
    const passed = fork.choice ? (fork.choice === fork.left ? 1 : -1) * fork.after ** 1.4 * 16 : 0;
    sign.position.copy(camera.position).addScaledVector(frame.side, -distance).addScaledVector(frame.out, -1.45 + passed);
    sign.position.y = frame.threshold.y - ROAD_DROP;
    sign.scale.set(4.7, 4.7, 1);
    const light = Math.min(1.25, 2.3 * Math.exp(-distance * 0.085));
    sign.material.color.setRGB(light * 0.96, light, light * 0.84);
    sign.material.opacity = THREE.MathUtils.smoothstep(fork.turn, 0.45, 0.85) * (1 - THREE.MathUtils.smoothstep(fork.after, 0.3, 0.6));
  }

  function updateNote(view, sweep) {
    note.visible = Boolean(view.note);
    if (!note.visible) return;
    const { time, lie, left } = view.note;
    writing.draw(words.note(view.note), Math.min(1, time / 1.5), motion.matches ? 1 : Math.min(1, Math.max(0, time - 1.5) / 2.2));
    note.position.copy(frame.threshold).addScaledVector(frame.out, -0.075);
    note.position.y += model ? 1.13 : 1.40;
    note.rotation.y = model ? -Math.PI / 2 : 0;
    // From the inside it reads the right way round; from the outside it does not.
    note.scale.set((model ? 1.06 : 1.9) * (lie ? -1 : 1), model ? 0.55 : 0.95, 1);
    noteMaterial.opacity = Math.min(1, time / 0.35) * Math.min(1, left / 0.5);
    const light = view.dark ? 0.34 : 0.62 + 0.38 * sweep;
    noteMaterial.color.setRGB(light * 0.95, light, light * 0.88);
  }

  const backdrops = new Map();
  const random = seededRandom(917);
  const rainData = new Float32Array(280 * 6);
  const rain = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(rainData, 3);
  position.setUsage(THREE.DynamicDrawUsage);
  rain.setAttribute('position', position);
  const drops = Array.from({ length: 280 }, () =>
    [(random() - 0.5) * 15, random() * 5, 0.09 + random() * 13, 3.4 + random() * 3]);
  const rainLines = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({
    color: 0xb4c2a5, transparent: true, opacity: 0.22, depthWrite: false
  }));
  rainLines.frustumCulled = false;
  world.add(rainLines);

  const flakeData = new Float32Array(420 * 3);
  const flakes = new THREE.BufferGeometry();
  const flakePosition = new THREE.BufferAttribute(flakeData, 3);
  flakePosition.setUsage(THREE.DynamicDrawUsage);
  flakes.setAttribute('position', flakePosition);
  const snowfall = Array.from({ length: 420 }, () =>
    [(random() - 0.5) * 13, random() * 5, 0.12 + random() ** 1.5 * 12, 0.55 + random() * 0.6, random() * 6.3]);
  const dot = document.createElement('canvas');
  dot.width = dot.height = 16;
  const soft = dot.getContext('2d');
  const blur = soft.createRadialGradient(8, 8, 1, 8, 8, 8);
  blur.addColorStop(0, '#fff');
  blur.addColorStop(1, '#fff0');
  soft.fillStyle = blur;
  soft.fillRect(0, 0, 16, 16);
  const flakeMap = new THREE.CanvasTexture(dot);
  const snowPoints = new THREE.Points(flakes, new THREE.PointsMaterial({
    map: flakeMap, color: 0xd9e4dc, size: 0.05, transparent: true, opacity: 0.8, depthWrite: false
  }));
  snowPoints.frustumCulled = false;
  snowPoints.visible = false;
  world.add(snowPoints);

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const actors = createActors(world, art);
  const mirror = createMirror(renderer, art, surfaceMap, motion);
  let rect;
  let portrait;
  let mirrorBottom = 0;
  let roadOffset = 0;
  const anchor = new THREE.Vector2();
  const aperture = new THREE.Vector4();
  const point = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const across = new THREE.Vector3();
  const away = new THREE.Vector3();
  let gust = 0;
  const tint = new THREE.Color();

  void loadCabin().then(root => {
    if (!root) return;
    if (disposed) {
      disposeCabin(root);
      return;
    }
    modelNodes = inspectCabin(root);
    hideDriverSeat(modelNodes);
    baked = prepareCabin(root);
    const threshold = modelNodes.Door_Threshold.getWorldPosition(new THREE.Vector3());
    const driver = modelNodes.Eye_Driver.getWorldPosition(new THREE.Vector3());
    const direction = threshold.x >= driver.x ? 1 : -1;
    dawnSpill = warmDoorway(baked, threshold, direction);
    frame = { model: true, threshold, driver, out: new THREE.Vector3(direction, 0, 0), side: new THREE.Vector3(0, 0, direction) };
    for (const [index, name] of ['Door_Front', 'Door_Rear'].entries()) {
      const leaf = modelNodes[name];
      doorAngles[index] = leaf.rotation.y;
      const pane = modelNodes[name + '_Glass'];
      if (pane.parent !== leaf) leaf.attach(pane);
    }
    beadBase.copy(modelNodes.Bead.quaternion);
    model = root;
    fallback.visible = false;
    world.add(model);
    mirror.setCabin(root);
  });

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    portrait = bounds.height > bounds.width;
    const [w, h] = canvasResolution(bounds.width, bounds.height);
    renderer.setSize(w, h, false);
    look.resize(w, h);
    camera.aspect = w / h;
    const inner = mirrorFrame.getBoundingClientRect();
    rect = {
      x: Math.round((inner.left - bounds.left) * w / bounds.width),
      y: Math.round((bounds.bottom - inner.bottom) * h / bounds.height),
      w: Math.round(inner.width * w / bounds.width),
      h: Math.round(inner.height * h / bounds.height)
    };
    mirrorBottom = (inner.bottom - bounds.top) / bounds.height;
  }

  function positionCamera(view) {
    const shake = motion.matches ? 0 : view.shake * Math.sin(view.time * 60) * 0.036;
    frameDoor(camera, frame, portrait, shake);
    doorAperture(camera, frame, aperture, portrait ? 1 - mirrorBottom - 0.01 : 1);

    point.copy(frame.threshold).addScaledVector(frame.out, 38);
    point.y = camera.position.y;
    point.project(camera);
    anchor.set(portrait ? 0.52 : 0.745, THREE.MathUtils.clamp((point.y + 1) / 2, 0.38, 0.78));
    faceRoad(camera, frame, portrait, view.front);
    if (view.front) {
      point.copy(camera.position).addScaledVector(frame.side, -50).project(camera);
      heading.set((point.x + 1) / 2, (point.y + 1) / 2, camera.position.y - frame.threshold.y + ROAD_DROP);
      heading.y += noseDrop(view.fork) * 0.62;
    }
    // Weather falls in front of whatever the driver is looking at.
    if (view.front > 0.5) {
      origin.copy(camera.position).addScaledVector(frame.side, -1.15);
      origin.y = frame.threshold.y;
      across.copy(frame.out);
      away.copy(frame.side).negate();
    } else {
      origin.copy(frame.threshold);
      across.copy(frame.side);
      away.copy(frame.out);
    }
  }

  function updateSnow(view, dt, driving) {
    snowPoints.visible = view.snow;
    if (!view.snow) return;
    const ahead = away.dot(frame.out) < 0.5;
    gust += dt * (driving ? ahead ? 0 : 3.1 : 0.32);
    for (let i = 0; i < snowfall.length; i++) {
      const [x, y, z, speed, phase] = snowfall[i];
      const sway = Math.sin(view.time * 0.9 + phase) * 0.16;
      const side = ((x + gust * (0.7 + speed * 0.4) + sway + 6.5) % 13 + 13) % 13 - 6.5;
      const depth = ahead && driving ? 0.2 + ((z - view.time * 7) % 12 + 12) % 12 : z;
      point.copy(origin).addScaledVector(across, side).addScaledVector(away, depth);
      flakeData[i * 3] = point.x;
      flakeData[i * 3 + 1] = origin.y - 0.3 + 4.4 - ((y + view.time * speed) % 4.6);
      flakeData[i * 3 + 2] = point.z;
    }
    flakePosition.needsUpdate = true;
    snowPoints.material.opacity = view.stall || view.lampOut ? 0.34 : view.phase === 'road' && !ahead ? 0.34 : 0.82;
  }

  function updateRain(view, driving, sweep) {
    for (let i = 0; i < drops.length; i++) {
      const [x, y, z, speed] = drops[i];
      const head = 4.4 - ((y + view.time * speed) % 6);
      const base = i * 6;
      point.copy(origin).addScaledVector(across, x).addScaledVector(away, z);
      rainData[base] = point.x;
      rainData[base + 1] = origin.y + head;
      rainData[base + 2] = point.z;
      rainData[base + 3] = point.x - across.x * (driving ? 0.17 : 0.068);
      rainData[base + 4] = rainData[base + 1] + 0.15;
      rainData[base + 5] = point.z - across.z * (driving ? 0.17 : 0.068);
    }
    position.needsUpdate = true;
    rainLines.visible = view.phase !== 'dawn' && !view.snow;
    rainLines.material.opacity = view.stall ? 0.05 : view.front ? 0.16 : driving ? 0.016 + 0.22 * sweep : view.calm ? 0.10 : 0.18;
    rainLines.material.color.setHex(driving ? 0x929781 : 0xb4c2a5);
  }

  function windowMap(name, closeUp) {
    const key = closeUp ? 'cam-' + name : name;
    if (!contactMaps.has(key)) {
      const texture = art.texture(key);
      if (!closeUp) {
        texture.repeat.set(0.5, name === 'gulyabani' ? 0.41 : 0.60);
        texture.offset.y = 1 - texture.repeat.y;
      }
      contactMaps.set(key, texture);
    }
    return contactMaps.get(key);
  }

  function updateGlass(view, sweep) {
    const hit = view.glassHit >= 0;
    const roadTime = view.phase === 'road' ? view.seconds : 0;
    const pullingAway = THREE.MathUtils.smoothstep(roadTime, TUNING.windowRide, TUNING.windowRide + TUNING.windowFade);
    const lurking = view.stall && !view.stall.done && view.stall.gap > 0.34;
    const prying = view.pry >= 0 || view.slam >= 0 || lurking;
    const visitor = lurking ? view.stall.art : prying ? view.pryHunter : view.windowHunter;
    const release = prying ? Math.max(0, view.slam) : pullingAway;
    contact.visible = Boolean(visitor && (prying || hit) && release < 1);
    if (contact.visible) {
      const closeUp = art.ready('cam-' + visitor);
      const map = windowMap(visitor, closeUp);
      if (contactMaterial.map !== map) {
        contactMaterial.map = map;
        contactMaterial.needsUpdate = true;
      }
      const shudder = motion.matches || release > 0 ? 0 : prying ?
        Math.sin(view.time * 13) * 0.007 * (1 + view.pry) :
        Math.sin(view.time * 25) * 0.018 * Math.exp(-view.glassHit * 3.9);
      contact.position.copy(frame.threshold).addScaledVector(frame.out, 0.088 + release * 1.6)
        .addScaledVector(frame.side, (model ? 0.245 : 0.40) + shudder + release * 0.44);
      contact.position.y += (model ? 1.10 : 1.43) - release * 0.20;
      contact.rotation.y = model ? -Math.PI / 2 : 0;
      contact.scale.set(model ? 1.02 : 1.36, model ? 1.05 : 1.36, 1);
      contactMaterial.opacity = (1 - release) * (1 - release) * (lurking ? THREE.MathUtils.smoothstep(view.stall.gap, 0.34, 0.7) :
        prying ? THREE.MathUtils.smoothstep(view.pryDepth, 0.34, 0.56) : 1);
      const light = (view.dark ? 0.64 : 1.30 + 0.20 * sweep) * (1 - release * 0.76) *
        (lurking ? 0.30 + 0.42 * view.stall.gap : view.pry >= 0 ? 0.55 + 0.45 * view.pry : 1);
      contactMaterial.color.setRGB(light, light * 0.99, light * 0.88);
    }

    if (prying && !fingerMap && art.ready('parmak')) fingerMap = art.texture('parmak', null);
    fingers.visible = Boolean(fingerMap && view.pry > 0.04);
    if (fingers.visible) {
      if (fingerMaterial.map !== fingerMap) {
        fingerMaterial.map = fingerMap;
        fingerMaterial.needsUpdate = true;
      }
      const grip = THREE.MathUtils.smoothstep(view.pry, 0.04, 0.2);
      // Lay them flat on the rear leaf, hooked over its free edge and pointing at the hinge.
      const angle = view.door * 1.52;
      const size = 0.25;
      const reach = (model ? 0.555 : 1.05) - size * (0.47 - (1 - grip) * 0.4);
      point.copy(frame.side).multiplyScalar(Math.cos(angle)).addScaledVector(frame.out, Math.sin(angle));
      fingers.position.copy(frame.threshold).addScaledVector(frame.side, model ? 0.575 : 1.07).addScaledVector(point, -reach);
      fingers.position.addScaledVector(frame.out, -0.05 * Math.cos(angle)).addScaledVector(frame.side, 0.05 * Math.sin(angle));
      fingers.position.y += 0.84;
      fingers.rotation.y = Math.atan2(-point.z, point.x);
      fingers.scale.set(-size, size, 1);
      fingerMaterial.opacity = grip;
      const glow = view.dark ? 0.5 : 1.15;
      fingerMaterial.color.setRGB(glow, glow, glow * 0.9);
    }

    if ((hit || view.omen === 'palm' || view.stall) && !wetPrint && art.ready('el-izi')) wetPrint = art.texture('el-izi');
    const print = wetPrint ?? residueMap;
    for (const material of [residueMaterial, windMaterial]) {
      if (material.map !== print) {
        material.map = print;
        material.needsUpdate = true;
      }
    }
    residue.position.copy(frame.threshold).addScaledVector(frame.out, -0.072)
      .addScaledVector(frame.side, model ? -0.22 : -0.31);
    residue.position.y += model ? 0.94 : 1.08;
    residue.rotation.y = model ? -Math.PI / 2 : 0;
    residue.scale.set(model ? 0.31 : 0.40, model ? 0.34 : 0.44, 1);
    residueMaterial.opacity = hit ? (wetPrint ? 0.57 : 0.21) *
      THREE.MathUtils.smoothstep(view.glassHit, 0.08, 0.44) *
      (1 - THREE.MathUtils.smoothstep(view.glassHit, 1.34, 3.20)) : 0;
    residue.visible = residueMaterial.opacity > 0;

    const palm = view.omen === 'palm' ? Math.sin(Math.PI * view.omenTime / TUNING.omenLength) :
      view.stall ? THREE.MathUtils.smoothstep(view.stall.gap, 0.10, 0.17) * (1 - THREE.MathUtils.smoothstep(view.stall.gap, 0.42, 0.6)) * 0.8 : 0;
    windshield.position.copy(frame.threshold)
      .addScaledVector(frame.out, model && !portrait ? -0.42 : -0.08)
      .addScaledVector(frame.side, portrait ? -0.34 : -1.02);
    windshield.position.y += portrait ? 1.17 : 1.0;
    windshield.rotation.y = model && portrait ? Math.PI / 2 : 0;
    windshield.scale.set(portrait ? 0.46 : 0.34, portrait ? 0.48 : 0.36, 1);
    windMaterial.opacity = (wetPrint ? 0.54 : 0.19) * palm;
    windshield.visible = palm > 0;
  }

  function render(view, dt) {
    if (!rect) resize();
    if (!rect) return;
    const stop = LOCATIONS.includes(view.stopKind) ? view.stopKind : 'garaj';
    if (!backdrops.has(stop)) backdrops.set(stop, art.texture('durak-' + stop));

    const driving = view.moving;
    if (driving) roadOffset = (roadOffset + dt * (view.fork ? view.fork.choice ? 0.8 : 0.45 : 1)) % 360;
    const lamp = view.stall ? 0 : view.omen === 'figure' ? (view.omenTime / 1.17) % 1 : (roadOffset / 2.24) % 1;
    const sweep = driving ? Math.sin(Math.PI * lamp) ** 6 : view.stall ? 0 : 0.32;
    const dawn = stop === 'son';
    // The garage tube loses intensity with one slow, irregular oscillation.
    const fixture = stop === 'garaj' && !driving ? 0.79 + Math.sin(view.time * 8.1) * 0.13 : 1;
    const lighting = (view.dark ? 0.17 : view.stall ? 0.15 : view.lampOut ? 0.24 + 0.30 * sweep : view.front ? 0.62 : dawn ? 1.44 : 0.49 + 0.55 * sweep) * fixture;
    tint.setRGB(dawn ? 1.22 : 0.83, 1, dawn ? 0.80 : 0.86);
    const glassLight = view.front ? 0.2 : view.phase === 'road' ? 0.13 + 0.39 * sweep : dawn ? 0.40 : 0.58;
    if (baked) {
      tintCabin(baked, lighting, tint, glassLight);
      dawnSpill.value = dawn ? 0.25 + Math.max(0, view.door) * 0.75 : 0;
    }
    glass.opacity = view.phase === 'road' ? 0.04 + sweep * 0.09 : 0.23;
    street.position.copy(frame.threshold).addScaledVector(frame.out, 2.15)
      .addScaledVector(frame.side, -3.8 + (driving ? lamp * 7.6 : 3.2));
    street.position.y += 2.8;
    street.intensity = dawn ? 32 : 8.6 * lighting;
    street.color.setHex(dawn ? 0xffc797 : 0xd5dc9a);
    ambient.intensity = lighting * 2.1;
    dashLamp.intensity = view.dark || view.lampOut || view.stall ? 0 : 1.35 * fixture;
    const open = view.phase === 'road' ? view.door : THREE.MathUtils.smoothstep(view.door, 0, 1);
    for (const { hinge, fold, side } of doors) {
      hinge.rotation.y = side * open * 1.47;
      fold.rotation.y = -side * open * 2.94;
    }
    const swing = motion.matches ? 0 : Math.sin(view.time * (driving ? 5.5 : 2.7)) * (driving ? 0.16 : 0.038);
    charm.rotation.z = swing;
    if (modelNodes) {
      modelNodes.Door_Front.rotation.y = doorAngles[0] + open * 1.52;
      modelNodes.Door_Rear.rotation.y = doorAngles[1] - open * 1.52;
      modelNodes.Bead.quaternion.copy(beadBase).multiply(rotation.setFromAxisAngle(forward, swing));
      seatNames.forEach(([normal, sunk], index) => {
        const absent = view.board[index]?.kind === 'absent';
        modelNodes[normal].visible = !absent;
        modelNodes[sunk].visible = absent;
      });
    }

    positionCamera(view);
    updateRain(view, driving, sweep);
    updateSnow(view, dt, driving);
    updateGlass(view, sweep);
    updateSign(view);
    updateNote(view, sweep);
    actors.update(view, frame, camera, portrait ? mirrorBottom + 0.016 : 0.025, sweep, motion.matches, stop, aperture);

    look.begin(backdrops.get(stop), view, anchor, aperture, roadOffset, lamp, camera, heading);
    renderer.render(world, camera);
    if (rect.w > 0 && rect.h > 0) mirror.render(view, rect, look.frame, sweep);
    renderer.setViewport(0, 0, canvas.width, canvas.height);
    look.composite(view, rect);
  }

  return {
    seatPoints: mirror.seatPoints,
    headRows(view) {
      return mirrorHeadRows(view.board, mirrorFrame.getBoundingClientRect().height);
    },
    render, resize,
    setWords(next) { words = next; },
    reset() { roadOffset = 0; },
    dispose() {
      disposed = true;
      mirror.dispose();
      actors.dispose();
      look.dispose();
      for (const map of backdrops.values()) map.dispose();
      for (const map of [...contactMaps.values(), surfaceMap, residueMap, flakeMap, signMap]) map.dispose();
      writing.dispose();
      wetPrint?.dispose();
      fingerMap?.dispose();
      if (model) {
        world.remove(model);
        disposeCabin(model);
      }
      world.traverse(node => {
        node.geometry?.dispose();
        node.material?.dispose();
      });
      renderer.dispose();
    }
  };
}
