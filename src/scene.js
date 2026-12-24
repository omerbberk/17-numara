import * as THREE from 'three';
import { createActors } from './actors.js';
import { createMirror } from './mirror.js';
import { LOCATIONS, seededRandom } from './stops.js';

export function createScene(canvas, mirrorFrame, art) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, alpha: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a2524);
  scene.fog = new THREE.FogExp2(0x34413a, 0.058);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.045, 72);
  const ambient = new THREE.HemisphereLight(0xc8b890, 0x526357, 1.6);
  const street = new THREE.PointLight(0xffac5e, 18, 21, 1.7);
  const dashLamp = new THREE.PointLight(0x98ae96, 1.7, 5, 2);
  street.position.set(-1, 2.3, -4);
  dashLamp.position.set(-1, 0.65, -1.1);
  scene.add(ambient, street, dashLamp);

  const materials = {
    shell: new THREE.MeshStandardMaterial({ color: 0x333c35, roughness: 0.74 }),
    edge: new THREE.MeshStandardMaterial({ color: 0x7a7359, roughness: 0.46, metalness: 0.16 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x181c19, roughness: 0.85 }),
    dash: new THREE.MeshStandardMaterial({ color: 0x41372e, roughness: 0.72 }),
    vinyl: new THREE.MeshStandardMaterial({ color: 0x664c40, roughness: 0.66 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6f7065, roughness: 0.24, metalness: 0.32 }),
    road: new THREE.MeshStandardMaterial({ color: 0x2a302d, roughness: 0.33 }),
    curb: new THREE.MeshStandardMaterial({ color: 0x625a4a, roughness: 0.84 })
  };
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
    block(scene, materials.shell, x, 0.71, -1.94, 0.16, 2.45, 0.18);
    block(scene, materials.edge, x - side * 0.071, 0.69, -1.825, 0.025, 2.36, 0.025);
    block(scene, materials.rubber, x - side * 0.088, 0.65, -1.9, 0.042, 2.3, 0.06);
  }
  block(scene, materials.shell, 0.52, 1.94, -1.94, 2.45, 0.23, 0.22);
  block(scene, materials.edge, 0.52, 1.835, -1.82, 2.32, 0.03, 0.045);
  block(scene, materials.shell, 0.52, -0.55, -1.95, 2.32, 0.21, 0.34);
  for (let i = 0; i < 5; i++) {
    block(scene, materials.edge, 0.52, -0.441, -2.1 + i * 0.053, 2.2, 0.014, 0.018);
  }
  block(scene, materials.shell, 2.45, 0.7, -1.92, 1.5, 2.65, 0.21);
  block(scene, materials.rubber, 1.95, 0.72, -1.798, 0.3, 2.18, 0.08);
  block(scene, materials.vinyl, 1.78, -0.17, -1.36, 0.55, 0.48, 0.35);
  block(scene, materials.dash, -1.94, -0.16, -1.21, 2.65, 0.58, 0.75).rotation.z = -0.095;
  block(scene, materials.vinyl, -1.85, 0.11, -1.235, 2.72, 0.092, 0.67).rotation.z = -0.095;
  block(scene, materials.edge, -1.7, 0.013, -0.845, 2.54, 0.022, 0.022).rotation.z = -0.095;
  block(scene, materials.rubber, -0.92, -0.145, -0.83, 0.67, 0.24, 0.042);
  for (let i = 0; i < 11; i++) {
    block(scene, materials.steel, -1.19 + i * 0.048, -0.12, -0.799, 0.015, 0.061, 0.027);
  }
  const radioGlow = new THREE.MeshBasicMaterial({ color: 0xb28450 });
  block(scene, radioGlow, -0.90, -0.204, -0.798, 0.22, 0.018, 0.018);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.036, 8, 38), materials.rubber);
  wheel.position.set(-1.25, 0.26, -1.025);
  wheel.rotation.set(0.4, -0.33, 0.12);
  scene.add(wheel);
  block(wheel, materials.rubber, 0, 0, 0, 0.64, 0.073, 0.05);
  block(wheel, materials.dash, 0, 0, 0.017, 0.18, 0.15, 0.04);
  block(scene, materials.shell, -3.0, 0.95, -1.94, 0.26, 2.43, 0.24);
  block(scene, materials.rubber, -0.1, 2.15, -1.85, 6.4, 0.31, 0.47);
  for (let i = 0; i < 62; i++) {
    const length = 0.07 + (i % 3) * 0.017;
    block(scene, i % 4 === 0 ? materials.edge : materials.dash,
      -3 + i * 0.098, 2.01 - length / 2, -1.69, 0.025, length, 0.029);
  }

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
    scene.add(hinge);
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
  scene.add(charm);

  const backdrops = new Map();
  const painted = new THREE.Mesh(new THREE.PlaneGeometry(52, 29.25),
    new THREE.MeshBasicMaterial({ fog: false }));
  painted.position.set(0.9, 1.95, -25);
  scene.add(painted);
  block(scene, materials.road, 0, -0.64, -13, 29, 0.2, 29);
  block(scene, materials.curb, 0, -0.543, -9.9, 29, 0.035, 0.22);
  const random = seededRandom(917);
  const reflectionMaterial = new THREE.MeshBasicMaterial({
    color: 0xea9f6b, transparent: true, opacity: 0.21, depthWrite: false
  });
  const streaks = Array.from({ length: 90 }, (_, i) => {
    const x = (random() - 0.5) * 25;
    const z = -2.5 - random() * 21;
    const mesh = block(scene, reflectionMaterial, x, -0.533, z, 0.17 + random() * 1.4,
      0.004, 0.023 + random() * 0.17);
    return { mesh, x, shift: 0.8 + i % 11 * 0.13 };
  });

  const rainData = new Float32Array(330 * 6);
  const rain = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(rainData, 3);
  position.setUsage(THREE.DynamicDrawUsage);
  rain.setAttribute('position', position);
  const drops = Array.from({ length: 330 }, () =>
    [(random() - 0.5) * 20, random() * 6, -2.1 - random() * 20, 3.5 + random() * 3]);
  const rainLines = new THREE.LineSegments(rain, new THREE.LineBasicMaterial({
    color: 0xb2bbab, transparent: true, opacity: 0.29, depthWrite: false
  }));
  rainLines.frustumCulled = false;
  scene.add(rainLines);
  const actors = createActors(scene, art);
  const mirror = createMirror(renderer, art);
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rect;
  let roadOffset = 0;

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const portrait = height > width;
    const scale = 360 / (portrait ? width : height);
    const w = Math.round(width * scale);
    const h = Math.round(height * scale);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = portrait ? 65 : 45;
    camera.updateProjectionMatrix();
    const frame = mirrorFrame.getBoundingClientRect();
    const bounds = canvas.getBoundingClientRect();
    rect = {
      x: Math.round((frame.left - bounds.left) * w / width),
      y: Math.round((bounds.bottom - frame.bottom) * h / height),
      w: Math.round(frame.width * w / width),
      h: Math.round(frame.height * h / height)
    };
  }

  function render(view, dt) {
    if (!rect) resize();
    if (!rect) return;
    const stop = LOCATIONS.includes(view.stopKind) ? view.stopKind : 'garaj';
    if (!backdrops.has(stop)) backdrops.set(stop, art.texture('durak-' + stop));
    if (painted.material.map !== backdrops.get(stop)) {
      painted.material.map = backdrops.get(stop);
      painted.material.needsUpdate = true;
    }
    const driving = view.phase === 'road' && !view.braking;
    if (driving) roadOffset = (roadOffset + dt) % 100;
    const passing = (roadOffset * 0.6) % 1;
    painted.position.x = driving ? -2.1 + Math.sin(roadOffset * 0.7) * 2.5 : 0.9;
    street.position.x = driving ? -7 + passing * 14 : -0.4;
    street.intensity = view.dark ? 1.5 : view.phase === 'dawn' ? 26 : 13;
    street.color.setHex(view.phase === 'dawn' ? 0xffc095 : 0xffac5e);
    ambient.intensity = view.dark ? 0.16 : view.phase === 'dawn' ? 2.5 : 1.35;
    dashLamp.intensity = view.dark ? 0 : 1.7;
    reflectionMaterial.opacity = view.phase === 'dawn' ? 0.2 : view.dark ? 0.045 : 0.18;
    for (const { mesh, x, shift } of streaks) {
      mesh.position.x = driving ? ((x + 12.5 + roadOffset * 5 * shift) % 25) - 12.5 : x;
    }
    drops.forEach(([x, y, z, speed], i) => {
      const head = 4.6 - ((y + view.time * speed) % 6);
      const base = i * 6;
      rainData[base] = x;
      rainData[base + 1] = head;
      rainData[base + 2] = z;
      rainData[base + 3] = x - (driving ? 0.23 : 0.075);
      rainData[base + 4] = head + 0.17;
      rainData[base + 5] = z - 0.03;
    });
    position.needsUpdate = true;
    rainLines.visible = view.phase !== 'dawn';
    rainLines.material.opacity = view.calm ? 0.13 : 0.29;
    actors.update(view);
    const open = view.door * view.door * (3 - 2 * view.door);
    for (const { hinge, fold, side } of doors) {
      hinge.rotation.y = side * open * 1.47;
      fold.rotation.y = -side * open * 2.94;
    }
    charm.rotation.z = motion.matches ? 0 : Math.sin(view.time * (driving ? 5.5 : 2.7)) * (driving ? 0.22 : 0.06);

    const portrait = camera.aspect < 1;
    const shake = motion.matches ? 0 : view.shake * Math.sin(view.time * 62) * 0.043;
    camera.position.set(-0.39 + shake, 1.18, 0.27);
    camera.lookAt(portrait ? 0.40 : 0.15, portrait ? 0.87 : 1.03, -2.5);
    renderer.setViewport(0, 0, canvas.width, canvas.height);
    renderer.render(scene, camera);
    if (rect.w > 0 && rect.h > 0) mirror.render(view, rect);
  }

  return {
    seatPoints: mirror.seatPoints, render, resize,
    reset() { roadOffset = 0; },
    dispose() {
      mirror.dispose();
      actors.dispose();
      for (const map of backdrops.values()) map.dispose();
      scene.traverse(node => {
        node.geometry?.dispose();
        node.material?.dispose();
      });
      renderer.dispose();
    }
  };
}
