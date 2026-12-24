import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const cabinFile = 'dolmus-ic.glb';
export const seatNames = Array.from({ length: 9 }, (_, index) => ['Seat_' + index, 'SeatSunk_' + index]);
const required = ['Cabin', 'Glass', 'Door_Front', 'Door_Rear', 'Door_Front_Glass', 'Door_Rear_Glass',
  'Dash', 'Wheel', 'Mirror_Frame', 'Bead', 'Eye_Driver', 'Eye_Mirror', 'Door_Threshold', ...seatNames.flat()];

export function inspectCabin(root) {
  const nodes = Object.fromEntries(required.map(name => [name, root.getObjectByName(name)]));
  if (required.some(name => !nodes[name])) return null;
  root.updateMatrixWorld(true);
  return nodes;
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

export function tintCabin(materials, light, tint) {
  for (const [material, color] of materials) material.color.copy(color).multiply(tint).multiplyScalar(light);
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
