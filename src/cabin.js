import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const cabinFile = 'dolmus-ic.glb';
export const seatNames = Array.from({ length: 9 }, (_, index) => ['Seat_' + index, 'SeatSunk_' + index]);
const required = ['Cabin', 'Glass', 'Door_Front', 'Door_Rear', 'Door_Front_Glass', 'Door_Rear_Glass',
  'Dash', 'Wheel', 'Mirror_Frame', 'Bead', 'Eye_Driver', 'Eye_Mirror', 'Door_Threshold', ...seatNames.flat()];

export function inspectCabin(root) {
  const nodes = Object.fromEntries(required.map(name => [name, root.getObjectByName(name)]));
  if (required.some(name => !nodes[name])) return null;
  nodes.Seat_Driver = root.getObjectByName('Seat_Driver') ?? null;
  root.updateMatrixWorld(true);
  return nodes;
}

export function hideDriverSeat(nodes) {
  if (nodes.Seat_Driver) {
    nodes.Seat_Driver.visible = false;
    return;
  }
  // The legacy atlas has the seat baked into the body mesh.
  const legacySeat = new THREE.Box3(
    new THREE.Vector3(-0.73, 0.004, -1.79),
    new THREE.Vector3(-0.19, 1.12, -1.16)
  );
  const point = new THREE.Vector3();
  nodes.Cabin.traverse(mesh => {
    if (!mesh.isMesh || !mesh.geometry.index || mesh.geometry.groups.length) return;
    const { index, attributes } = mesh.geometry;
    const inside = Array.from({ length: attributes.position.count }, (_, vertex) =>
      legacySeat.containsPoint(point.fromBufferAttribute(attributes.position, vertex).applyMatrix4(mesh.matrixWorld)));
    const kept = [];
    for (let offset = 0; offset < index.count; offset += 3) {
      const a = index.getX(offset);
      const b = index.getX(offset + 1);
      const c = index.getX(offset + 2);
      if (!inside[a] || !inside[b] || !inside[c]) kept.push(a, b, c);
    }
    if (kept.length < index.count) mesh.geometry.setIndex(kept);
  });
}

export function prepareCabin(root) {
  const replacements = new Map();
  const tinted = new Map();
  root.traverse(node => {
    if (!node.isMesh) return;
    const replace = source => {
      if (!replacements.has(source)) {
        const material = new THREE.MeshBasicMaterial({
          name: source.name, map: source.map, color: source.color ?? 0xffffff,
          opacity: source.opacity, transparent: source.transparent, alphaTest: source.alphaTest,
          depthWrite: source.depthWrite, side: source.side, vertexColors: source.vertexColors
        });
        replacements.set(source, material);
        tinted.set(material, material.color.clone());
      }
      return replacements.get(source);
    };
    node.material = Array.isArray(node.material) ? node.material.map(replace) : replace(node.material);
  });
  for (const material of replacements.keys()) material.dispose();
  return tinted;
}

export function tintCabin(materials, light, tint, glassLight = 1) {
  for (const [material, color] of materials) {
    material.color.copy(color).multiply(tint).multiplyScalar(light * (material.transparent ? glassLight : 1));
  }
}

export function warmDoorway(materials, threshold, direction) {
  const intensity = { value: 0 };
  for (const material of materials.keys()) {
    if (material.transparent) continue;
    material.onBeforeCompile = shader => {
      shader.uniforms.daylight = intensity;
      shader.uniforms.daylightOrigin = { value: threshold };
      shader.uniforms.daylightSide = { value: direction };
      shader.vertexShader = 'varying vec3 vCabinPosition;\n' + shader.vertexShader.replace(
        '#include <project_vertex>', `
          #include <project_vertex>
          vCabinPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `);
      shader.fragmentShader = `
        uniform float daylight, daylightSide;
        uniform vec3 daylightOrigin;
        varying vec3 vCabinPosition;
      ` + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 doorOffset = vCabinPosition - daylightOrigin;
        vec3 pool = vec3(doorOffset.x * daylightSide + 0.41, (doorOffset.y - 0.23) * 0.92,
          (doorOffset.z - 0.21 * doorOffset.x * daylightSide) * 1.85);
        float spill = exp(-dot(pool, pool) * 1.65) * daylight;
        diffuseColor.rgb *= vec3(1.0) + spill * vec3(0.66, 0.40, 0.15);
        diffuseColor.rgb += spill * vec3(0.019, 0.012, 0.005);
      `);
    };
  }
  return intensity;
}

export function disposeCabin(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse(node => {
    if (!node.isMesh) return;
    geometries.add(node.geometry);
    const list = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of list) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}

export async function loadCabin() {
  const catalog = JSON.parse(document.querySelector('#model-catalog')?.textContent ?? '[]');
  if (!catalog.includes(cabinFile)) return null;
  const url = new URL(import.meta.env.BASE_URL + 'models/' + cabinFile, document.baseURI);
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(path => {
    if (path.startsWith('blob:') || path.startsWith('data:') || path === url.href) return path;
    throw new Error('Cabin assets must be embedded in the GLB');
  });
  try {
    const { scene } = await new GLTFLoader(manager).loadAsync(url.href);
    if (inspectCabin(scene)) return scene;
    disposeCabin(scene);
  } catch {
    // The procedural cabin is already visible and remains usable.
  }
  return null;
}
