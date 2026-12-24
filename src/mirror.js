import * as THREE from 'three';
import { inspectCabin, seatNames, tintCabin } from './cabin.js';
import { TUNING } from './sim.js';

const rowLayout = [
  { top: 0.575, head: 0.229, bodyScale: 1.00, glow: 1.00, hem: 0.0 },
  { top: 0.296, head: 0.177, bodyScale: 0.87, glow: 1.12, hem: 0.24 },
  { top: 0.036, head: 0.140, bodyScale: 0.75, glow: 1.62, hem: 0.24 }
];
const headSource = { kadin: 116, isci: 114, yasli: 104, ogrenci: 112, hemsire: 111, bekci: 104 };
const leftToRight = [2.43, 0.76, -2.18];
const height = 3.2;
const width = 7.3;

export function mirrorHeadRows(board, mirrorHeight) {
  if (!(mirrorHeight > 0)) return [];
  return board.flatMap((rider, seat) => {
    if (!rider || rider.kind === 'absent') return [];
    const row = Math.floor(seat / 3);
    return [{ seat, row, kind: rider.kind, headHeight: Math.round(rowLayout[row].head * mirrorHeight) }];
  });
}

export function createMirror(renderer, art, surfaceMap, reducedMotion) {
  const cabin = new THREE.Scene();
  cabin.background = new THREE.Color(0x0f1915);
  cabin.fog = new THREE.Fog(0x131c18, 7, 20);
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.08, 24);
  camera.position.z = 5.2;
  const target = new THREE.WebGLRenderTarget(512, 232, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.SRGBColorSpace
  });
  const screen = new THREE.Scene();
  const display = new THREE.PlaneGeometry(2, 2);
  const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  screenCamera.position.z = 1;
  const uv = display.getAttribute('uv');
  for (let index = 0; index < uv.count; index++) uv.setX(index, 1 - uv.getX(index));
  const displayMaterial = new THREE.MeshBasicMaterial({ map: target.texture, depthTest: false, depthWrite: false });
  screen.add(new THREE.Mesh(display, displayMaterial));

  const box = new THREE.BoxGeometry();
  const fallback = new THREE.Group();
  const banks = new THREE.Group();
  cabin.add(fallback, banks);
  const shell = new THREE.MeshStandardMaterial({ color: 0x344338, roughness: 0.92, map: surfaceMap });
  const trim = new THREE.MeshStandardMaterial({ color: 0x59624b, roughness: 0.65, map: surfaceMap });
  const vinyl = new THREE.MeshStandardMaterial({ color: 0x414e3b, roughness: 0.83, map: surfaceMap });
  const seam = new THREE.MeshStandardMaterial({ color: 0x768067, roughness: 0.79 });
  const glass = new THREE.MeshBasicMaterial({ color: 0x25392f });
  const darkVinyl = new THREE.MeshStandardMaterial({ color: 0x222e24, roughness: 0.94 });
  const light = new THREE.HemisphereLight(0xe6e4b2, 0x719185, 1.8);
  const aisle = new THREE.PointLight(0xcad889, 8, 14, 1.6);
  aisle.position.set(0.1, 2.4, 2.8);
  cabin.add(light, aisle);
  const shellMaterials = [shell, trim, vinyl, seam, glass, darkVinyl];

  function block(parent, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(box, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }

  block(fallback, shell, 0, 0, -7.4, 7.5, 3.3, 0.3);
  block(fallback, glass, 0, 0.97, -7.19, 6.65, 0.85, 0.07);
  block(fallback, trim, 0, 1.4, -6.9, 7.5, 0.095, 0.12);
  block(fallback, shell, 0, -1.55, -3, 7.5, 0.15, 9);
  block(fallback, shell, 0, 1.54, -3, 7.5, 0.13, 9);
  for (const side of [-1, 1]) {
    block(fallback, shell, side * 3.46, 0, -2, 0.27, 3.1, 10);
    for (let row = 0; row < 3; row++) {
      block(fallback, trim, side * 3.26, -0.45 + row * 0.82, -row * 2 - 0.5, 0.16, 0.92, 1.65);
      block(fallback, glass, side * 3.18, -0.45 + row * 0.82, -row * 2 - 0.5, 0.07, 0.82, 1.5);
    }
  }

  const fogCanvas = document.createElement('canvas');
  [fogCanvas.width, fogCanvas.height] = [128, 80];
  const ctx = fogCanvas.getContext('2d');
  ctx.scale(1.55, 1);
  const mist = ctx.createRadialGradient(41, 39, 1, 41, 39, 36);
  mist.addColorStop(0, '#b5c5ae96');
  mist.addColorStop(0.42, '#abbcaf6f');
  mist.addColorStop(0.76, '#98ae9a31');
  mist.addColorStop(1, '#98ae9a00');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, 83, 80);
  const fogMap = new THREE.CanvasTexture(fogCanvas);
  fogMap.colorSpace = THREE.SRGBColorSpace;
  const fogMaterial = new THREE.SpriteMaterial({ map: fogMap, transparent: true, depthWrite: false, depthTest: false, opacity: 0.74 });
  const seats = [];
  const maps = new Map();
  const modelMaterials = new Map();
  for (let index = 0; index < 9; index++) {
    const row = Math.floor(index / 3);
    const layout = rowLayout[row];
    const x = leftToRight[index % 3] * (1 - row * 0.045);
    const top = (0.5 - layout.top) * height;
    // Keep the seat anchors fixed as the portraits move higher in the opening.
    const y = (0.5 - [0.635, 0.346, 0.068][row]) * height - [1.05, 0.84, 0.71][row];
    const z = -row * 1.96;
    const seat = new THREE.Group();
    const simple = new THREE.Group();
    seat.position.set(x, y, z);
    seat.add(simple);
    banks.add(seat);

    block(simple, shell, 0, -0.1, 0, 0.87, 0.22, 0.48);
    const back = block(simple, vinyl, 0, 0.43, -0.35, 1.33 * layout.bodyScale, 0.71, 0.24);
    back.rotation.x = -0.14;
    block(simple, trim, 0, 0.758, -0.229, 1.24 * layout.bodyScale, 0.052, 0.074);
    for (const line of [-0.38, 0.38]) {
      block(simple, seam, line * layout.bodyScale, 0.44, -0.217, 0.015, 0.54, 0.019).rotation.x = -0.14;
    }
    const cushion = block(simple, vinyl, 0, 0.075, 0.19, 1.32 * layout.bodyScale, 0.18, 0.92);
    const dent = block(simple, darkVinyl, 0, 0.075, 0.29, 0.75 * layout.bodyScale, 0.085, 0.63);
    const condensation = new THREE.Sprite(fogMaterial);
    condensation.scale.set(1.25, 0.74, 1);
    condensation.position.set(index % 3 === 2 ? -0.46 : 0.46, 0.60, -0.51);
    seat.add(condensation);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02 }));
    const swivel = { value: 0 };
    const hem = { value: new THREE.Vector2(0, 0.0001) };
    sprite.material.onBeforeCompile = shader => {
      shader.uniforms.swivel = swivel;
      shader.uniforms.hem = hem;
      shader.fragmentShader = 'uniform float swivel;\nuniform vec2 hem;\n' + shader.fragmentShader.replace(
        '#include <map_fragment>', `
          #ifdef USE_MAP
            vec2 sampleUv = vMapUv;
            float head = smoothstep(0.79, 0.87, sampleUv.y);
            float center = sampleUv.x - 0.25;
            sampleUv.x += head * swivel * (0.016 - 0.51 * center * abs(center));
            vec4 sampledDiffuseColor = texture2D(map, sampleUv);
            sampledDiffuseColor.rgb *= 1.0 - head * swivel * (0.08 + center * 0.5);
            sampledDiffuseColor.a *= smoothstep(hem.x, hem.y, vMapUv.y);
            diffuseColor *= sampledDiffuseColor;
          #endif
        `);
    };
    sprite.center.set(0.5, 1);
    sprite.position.set(0, top - y, 0.59);
    seat.add(sprite);

    const point = new THREE.Vector3(x, top - height * 0.145, z).project(camera);
    seats.push({
      seat, simple, sprite, swivel, hem, top: top - y, cushion, dent, condensation, layout,
      point: { x: (1 - point.x) / 2, y: (1 - point.y) / 2 }
    });
  }

  function copyModel(node) {
    const clone = node.clone(true);
    clone.traverse(mesh => {
      if (!mesh.isMesh) return;
      function copy(source) {
        const material = source.clone();
        modelMaterials.set(material, material.color.clone());
        return material;
      }
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
    });
    return clone;
  }

  function setCabin(root) {
    const nodes = inspectCabin(root);
    if (!nodes) return;

    if (!nodes.Seat_Driver) {
      // Look from behind the baked driver's seat, before the passenger rows.
      camera.position.z = 3.12;
      camera.updateMatrixWorld(true);
    }
    const modelShell = new THREE.Group();
    const eye = nodes.Eye_Mirror.getWorldPosition(new THREE.Vector3());
    modelShell.position.set(eye.x * 3.72, -2.02, Math.min(0, eye.z + 1.24));
    modelShell.rotation.y = Math.PI;
    modelShell.scale.set(3.72, 2.02, 3.26);
    for (const key of ['Cabin', 'Glass']) {
      const clone = copyModel(nodes[key]);
      nodes[key].matrixWorld.decompose(clone.position, clone.quaternion, clone.scale);
      modelShell.add(clone);
    }
    const driverSeat = modelShell.getObjectByName('Seat_Driver');
    if (driverSeat) driverSeat.visible = false;
    cabin.add(modelShell);
    fallback.visible = false;
    for (const [index, slot] of seats.entries()) {
      [slot.normalModel, slot.sunkModel] = seatNames[index].map(name => {
        const model = copyModel(nodes[name]);
        model.position.set(0, -0.24, 0.03);
        model.rotation.set(0, Math.PI, 0);
        model.scale.set(3.02 * slot.layout.bodyScale, 1.23, 1.68);
        slot.seat.add(model);
        return model;
      });
      slot.simple.visible = false;
    }
  }

  function riderMap(rider, standing) {
    const reverse = rider.kind === 'reversed';
    const key = (reverse ? 'ters-' + rider.art : rider.art) + (standing ? '-ayakta' : '');
    if (!maps.has(key)) {
      const map = art.texture(reverse ? 'ters-' + rider.art : rider.art);
      const pixels = reverse ? 384 : 768;
      const cropHeight = reverse ? 359 : standing ? 400 : 224;
      const cropWidth = reverse ? 379 : 284;
      const cropTop = reverse ? 17 : 26;
      const headPixels = reverse ? 223 : headSource[rider.art] ?? 108;
      map.repeat.set(cropWidth / pixels, cropHeight / pixels);
      map.offset.set((384 - cropWidth) / (2 * pixels), 1 - (cropTop + cropHeight) / pixels);
      maps.set(key, { map, cropHeight, cropWidth, headPixels });
    }
    return maps.get(key);
  }

  // The other seventeen, seen through the rear window: lamps first, then the whole front of it.
  const chaserUniforms = { map: { value: null }, gap: { value: 0 }, time: { value: 0 }, ready: { value: 0 } };
  const chaserMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: chaserUniforms,
    vertexShader: 'varying vec2 at;\nvoid main() { at = (modelMatrix * vec4(position, 1.0)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D map;
      uniform float gap, time, ready;
      varying vec2 at;
      void main() {
        float size = 0.11 + 1.85 * pow(gap, 2.3);
        vec2 sway = vec2(sin(time * 1.7) * 0.05, sin(time * 9.0) * 0.006) * (0.4 + gap);
        vec2 local = (at - vec2(-0.74, 0.31 - size * 0.06) - sway) / size + 0.5;
        // The mirror turns pictures around; the number on this one still reads the right way.
        vec2 uv = vec2(1.0 - local.x, local.y);
        vec4 body = texture2D(map, clamp(uv, 0.0, 1.0));
        float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
        vec3 color = body.rgb * body.a * inside * ready * smoothstep(0.35, 0.85, gap) * 0.95;
        for (int i = 0; i < 2; i++) {
          vec2 lamp = local - vec2(i == 0 ? 0.258 : 0.742, 0.348);
          float d = dot(lamp, lamp);
          color += vec3(1.0, 0.94, 0.62) * (exp(-d * 320.0) * 1.2 + exp(-d * 34.0) * (0.24 - 0.08 * gap) + 0.0009 / (d + 0.02));
        }
        float edge = smoothstep(-0.36, -0.26, at.y) * (1.0 - smoothstep(0.76, 0.86, at.y));
        gl_FragColor = vec4(color * edge * smoothstep(0.0, 0.08, gap), 1.0);
        #include <colorspace_fragment>
      }`
  });
  const chaser = new THREE.Mesh(display, chaserMaterial);
  chaser.position.set(-0.1, 0.27, -4.55);
  chaser.scale.set(2.95, 0.60, 1);
  chaser.visible = false;
  cabin.add(chaser);
  const glareMaterial = new THREE.MeshBasicMaterial({ color: 0xfff0b4, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, map: fogMap });
  const glare = new THREE.Mesh(box, glareMaterial);
  glare.position.set(-0.74, 0.2, 2);
  glare.scale.set(9, 4.6, 0.01);
  glare.renderOrder = 5;
  glare.visible = false;
  cabin.add(glare);
  let chaserMap = null;

  function follow(view) {
    const gap = view.tail?.gap ?? 0;
    chaser.visible = glare.visible = gap > 0;
    if (!chaser.visible) return 0;
    if (!chaserMap) {
      art.preload('on-17');
      if (art.ready('on-17')) chaserUniforms.map.value = chaserMap = art.texture('on-17');
    }
    chaserUniforms.ready.value = chaserMap ? 1 : 0;
    chaserUniforms.gap.value = gap;
    chaserUniforms.time.value = reducedMotion.matches ? 0 : view.time;
    glareMaterial.opacity = 0.09 * gap ** 3;
    return gap;
  }

  const tint = new THREE.Color();
  let rise = 0;
  return {
    seatPoints: seats.map(seat => seat.point),
    setCabin,
    render(view, rect, frame, streetLight) {
      const reflectionLost = view.ending === 'mirror';
      const dim = view.lampOut || view.stall ? 0.045 + (view.stall ? 0.05 : 0) : view.dark ? 0.27 : view.phase === 'dawn' ? 1.32 : 1.12 + streetLight * 0.20;
      // Its headlights leave the riders in the dark, seen against the light.
      const back = 1 - 0.5 * follow(view) ** 2;
      light.intensity = 1.9 * dim;
      aisle.intensity = 8 * dim;
      tint.setRGB(0.91, 1, 0.86);
      tintCabin(modelMaterials, dim, tint);
      fogMaterial.color.setScalar(view.lampOut || view.stall ? 0.1 : 1);
      const glance = view.omen === 'glance' ? view.board.findIndex(rider => rider?.kind === 'human') : -1;
      if (view.standing < 0) rise = 0;
      else rise += (1 - rise) * (reducedMotion.matches ? 1 : 0.09);
      for (const [index, slot] of seats.entries()) {
        const rider = reflectionLost ? null : view.board[index];
        const absent = rider?.kind === 'absent';
        slot.sprite.visible = Boolean(rider && !absent);
        slot.cushion.scale.y = absent ? 0.066 : 0.18;
        slot.cushion.position.y = absent ? 0.014 : 0.075;
        slot.dent.visible = absent;
        slot.condensation.visible = absent;
        if (slot.normalModel) {
          slot.normalModel.visible = !absent;
          slot.sunkModel.visible = absent;
        }
        if (!slot.sprite.visible) continue;
        const standing = index === view.standing;
        const { map, cropHeight, cropWidth, headPixels } = riderMap(rider, standing);
        const material = slot.sprite.material;
        if (material.map !== map) {
          material.map = map;
          material.needsUpdate = true;
        }
        const headHeight = slot.layout.head * height;
        const spriteHeight = headHeight * cropHeight / headPixels;
        const humanMotion = rider.kind === 'human' && view.phase === 'road' && !reducedMotion.matches;
        const lean = humanMotion ? Math.sin(view.time * 2.45 + index * 1.3) : 0;
        const turn = index === glance && !reducedMotion.matches ?
          Math.sin(Math.PI * Math.min(1, view.omenTime / TUNING.omenLength)) : 0;
        slot.swivel.value = turn;
        slot.sprite.scale.set(spriteHeight * cropWidth / cropHeight * 0.84, spriteHeight, 1);
        slot.sprite.position.x = lean * 0.04 + turn * 0.07;
        slot.sprite.position.y = slot.top + lean * 0.016 + (standing ? rise * headHeight * [0.62, 0.85, 0.42][Math.floor(index / 3)] : 0);
        material.rotation = lean * 0.031 - turn * 0.16;
        const { hem } = slot.layout;
        const glow = (standing ? 1 + rise * 0.35 : 1) * slot.layout.glow * (rider.kind === 'reversed' ? 1.5 : rider.kind === 'copy' ? 0.86 : 1);
        slot.hem.value.set(map.offset.y - 0.0001, map.offset.y + map.repeat.y * hem);
        material.color.setRGB(1.34 * dim * glow * back, 1.32 * dim * glow * back, 1.22 * dim * glow * back);
      }
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(cabin, camera);
      renderer.setRenderTarget(frame);
      renderer.setViewport(rect.x, rect.y, rect.w, rect.h);
      renderer.setScissor(rect.x, rect.y, rect.w, rect.h);
      renderer.setScissorTest(true);
      renderer.render(screen, screenCamera);
      renderer.setScissorTest(false);
    },
    dispose() {
      target.dispose();
      for (const { map } of maps.values()) map.dispose();
      for (const slot of seats) slot.sprite.material.dispose();
      for (const material of [...shellMaterials, ...modelMaterials.keys(), fogMaterial, displayMaterial, chaserMaterial, glareMaterial]) material.dispose();
      chaserMap?.dispose();
      fogMap.dispose();
      box.dispose();
      display.dispose();
    }
  };
}
