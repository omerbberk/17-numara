import * as THREE from 'three';

export function createMirror(renderer, art) {
  const cabin = new THREE.Scene();
  cabin.background = new THREE.Color(0x151d1c);
  cabin.fog = new THREE.Fog(0x1b2624, 9, 22);
  const camera = new THREE.OrthographicCamera(-3.65, 3.65, 1.53, -1.53, 0.1, 28);
  camera.position.set(0, 0, 9);
  const target = new THREE.WebGLRenderTarget(384, 160, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter
  });
  const screen = new THREE.Scene();
  const screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  screenCamera.position.z = 1;
  const surface = new THREE.PlaneGeometry(2, 2);
  const uv = surface.getAttribute('uv');
  for (let index = 0; index < uv.count; index++) uv.setX(index, 1 - uv.getX(index));
  screen.add(new THREE.Mesh(surface, new THREE.MeshBasicMaterial({ map: target.texture })));
  const shell = new THREE.MeshStandardMaterial({ color: 0x32352c, roughness: 0.85 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x706651, roughness: 0.52 });
  const vinyl = new THREE.MeshStandardMaterial({ color: 0x745647, roughness: 0.61 });
  const piping = new THREE.MeshStandardMaterial({ color: 0xa88a6c, roughness: 0.68 });
  const glass = new THREE.MeshBasicMaterial({ color: 0x314742 });
  const fogMaterial = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, opacity: 0.84 });
  const light = new THREE.HemisphereLight(0xffe4b3, 0x7a9890, 2.25);
  cabin.add(light);
  const aisle = new THREE.PointLight(0xffb873, 13, 13, 1.6);
  aisle.position.set(-0.6, 2.4, 2);
  cabin.add(aisle);
  const box = new THREE.BoxGeometry();
  function block(parent, material, x, y, z, w, h, d) {
    const mesh = new THREE.Mesh(box, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  block(cabin, shell, 0, 0, -7.4, 7.5, 3.3, 0.3);
  block(cabin, glass, 0, 0.98, -7.19, 6.7, 0.72, 0.04);
  block(cabin, trim, 0, 1.39, -6.9, 7.5, 0.12, 0.12);
  block(cabin, trim, 0, 0.56, -7.11, 7.5, 0.05, 0.09);
  block(cabin, shell, 0, -1.46, -3, 7.5, 0.15, 9);
  block(cabin, shell, 0, 1.48, -3, 7.5, 0.22, 9);
  block(cabin, trim, -0.62, 1.46, -3, 0.08, 0.18, 9);
  for (const side of [-1, 1]) {
    const panel = block(cabin, shell, side * 3.47, 0, -3, 0.33, 3.1, 8.7);
    panel.rotation.y = side * 0.045;
    for (let row = 0; row < 3; row++) {
      block(cabin, trim, side * 3.28, 0.05 + row * 0.58, -row * 2 - 0.5, 0.22, 0.8, 1.62);
      block(cabin, glass, side * 3.15, 0.08 + row * 0.58, -row * 2 - 0.5, 0.08, 0.66, 1.49);
    }
  }

  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = 64;
  fogCanvas.height = 32;
  const ctx = fogCanvas.getContext('2d');
  ctx.scale(1, 0.5);
  const moisture = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  moisture.addColorStop(0, '#bec5a9dd');
  moisture.addColorStop(0.55, '#adbba7a0');
  moisture.addColorStop(1, '#9aab9600');
  ctx.fillStyle = moisture;
  ctx.fillRect(0, 0, 64, 64);
  fogMaterial.map = new THREE.CanvasTexture(fogCanvas);
  const seats = [];
  const maps = new Map();
  for (let index = 0; index < 9; index++) {
    const row = Math.floor(index / 3);
    const x = [2.37, 0.66, -2.16][index % 3] * (1 - row * 0.035);
    const y = -1.32 + row * 0.92;
    const z = -row * 2.4;
    const seat = new THREE.Group();
    seat.position.set(x, y, z);
    cabin.add(seat);

    block(seat, shell, 0, -0.15, 0, 0.9, 0.3, 0.52);
    const back = block(seat, vinyl, 0, 0.34, -0.32, 1.23, 0.67, 0.24);
    back.rotation.x = -0.12;
    block(seat, piping, 0, 0.63, -0.21, 1.14, 0.04, 0.03);
    for (const seam of [-0.4, 0, 0.4]) {
      block(seat, piping, seam, 0.38, -0.18, 0.016, 0.47, 0.02).rotation.x = -0.12;
    }
    const cushion = block(seat, vinyl, 0, 0.055, 0.26, 1.25, 0.18, 0.97);
    const dent = block(seat, new THREE.MeshStandardMaterial({ color: 0x382b26 }),
      0, 0.11, 0.29, 0.75, 0.10, 0.55);
    const condensation = new THREE.Sprite(fogMaterial);
    condensation.scale.set(1.1, 0.66, 1);
    condensation.position.set(index % 3 === 2 ? -0.96 : 0.86, 0.48, -0.62);
    seat.add(condensation);
    const rider = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, alphaTest: 0.04 }));
    rider.center.set(0.5, 0.02);
    rider.position.set(0, 0.13, 0.58);
    rider.scale.set(0.96, 0.81, 1);
    seat.add(rider);
    const point = new THREE.Vector3(x, y + 0.40, z).project(camera);
    seats.push({
      point: { x: (1 - point.x) / 2, y: (1 - point.y) / 2 }, rider, cushion, dent, condensation
    });
  }

  function riderMap(rider) {
    const reverse = rider.kind === 'reversed';
    const key = reverse ? 'ters-' + rider.art : rider.art;
    if (!maps.has(key)) {
      const map = art.texture(key);
      if (!reverse) {
        map.repeat.set(0.5, 0.49);
        map.offset.set(0, 0.51);
      }
      maps.set(key, map);
    }
    return maps.get(key);
  }

  return {
    seatPoints: seats.map(seat => seat.point),
    render(view, rect) {
      const reflectionLost = view.ending === 'mirror';
      light.intensity = view.dark ? 0.15 : view.phase === 'dawn' ? 2.9 : 1.82;
      aisle.intensity = view.dark ? 0 : 9 + Math.sin(view.time * 1.65) * 2.2;
      for (let index = 0; index < seats.length; index++) {
        const seat = seats[index];
        const rider = reflectionLost ? null : view.board[index];
        const absent = rider?.kind === 'absent';
        seat.rider.visible = Boolean(rider && !absent);
        seat.cushion.scale.y = absent ? 0.068 : 0.18;
        seat.cushion.position.y = absent ? 0.016 : 0.055;
        seat.dent.visible = absent;
        seat.condensation.visible = absent;
        if (seat.rider.visible) {
          const material = seat.rider.material;
          const map = riderMap(rider);
          if (material.map !== map) {
            material.map = map;
            material.needsUpdate = true;
          }
          material.color.setScalar(view.dark ? 0.15 : view.phase === 'dawn' ? 1 : 0.87);
        }
      }
      renderer.setRenderTarget(target);
      renderer.render(cabin, camera);
      renderer.setRenderTarget(null);
      renderer.setViewport(rect.x, rect.y, rect.w, rect.h);
      renderer.setScissor(rect.x, rect.y, rect.w, rect.h);
      renderer.setScissorTest(true);
      renderer.render(screen, screenCamera);
      renderer.setScissorTest(false);
    },
    dispose() {
      target.dispose();
      for (const map of maps.values()) map.dispose();
      box.dispose();
      cabin.traverse(node => node.material?.dispose());
      fogMaterial.map.dispose();
      surface.dispose();
      screen.children[0].material.dispose();
    }
  };
}
