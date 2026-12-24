import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

const aim = new Vector3();
const projection = new Vector3();

export function frameDoor(camera, frame, portrait, shake = 0) {
  camera.position.copy(frame.driver).addScaledVector(frame.side, shake);
  if (frame.model) {
    // Pull the wide shot back from the driver's eye to keep the wheel in frame.
    camera.position.addScaledVector(frame.out, portrait ? -0.25 : -0.33);
    camera.position.addScaledVector(frame.side, portrait ? 0.19 : 0.49);
    camera.position.y -= portrait ? 0.015 : 0.11;
  }
  camera.fov = portrait ? (frame.model ? 75 : 66) : (frame.model ? 64 : 49);
  const ahead = frame.model ? portrait ? -0.28 : -0.75 : -0.13;
  aim.copy(frame.threshold).addScaledVector(frame.side, ahead);
  aim.y += portrait ? 0.95 : 0.99;
  camera.lookAt(aim);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  projection.copy(frame.threshold);
  projection.y += 0.82;
  projection.project(camera);
  camera.projectionMatrix.elements[8] = projection.x - (portrait ? 0.035 : 0.465);
  camera.projectionMatrix.elements[9] = projection.y + (portrait ? 0.22 : 0.09);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

const frontAim = new Vector3();
const frontTurn = new Quaternion();
const level = new Matrix4();
const up = new Vector3(0, 1, 0);
export const ROAD_DROP = 0.42;

// Turns the driver's head from the door to the windshield; `turn` runs from 0 to 1.
export function faceRoad(camera, frame, portrait, turn) {
  if (turn <= 0) return;
  const amount = MathUtils.smoothstep(turn, 0, 1);
  const { elements } = camera.projectionMatrix;
  const [shiftX, shiftY] = [elements[8], elements[9]];
  frontAim.copy(frame.driver).addScaledVector(frame.out, portrait ? 0.35 : 0.25).addScaledVector(frame.side, portrait ? 0.55 : 0.45);
  camera.position.lerp(frontAim, amount);
  // The horizon stays level so the drawn road and the figure on it agree.
  projection.set(0, 0, 0);
  aim.copy(frame.side).negate();
  frontTurn.setFromRotationMatrix(level.lookAt(projection, aim, up));
  camera.quaternion.slerp(frontTurn, amount);
  camera.fov = MathUtils.lerp(camera.fov, portrait ? 72 : 60, amount);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  camera.projectionMatrix.elements[8] = MathUtils.lerp(shiftX, portrait ? 0 : -0.46, amount);
  camera.projectionMatrix.elements[9] = MathUtils.lerp(shiftY, portrait ? 0.08 : 0.05, amount);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

// The nose drops once there is no road left under it.
export function noseDrop(fork) {
  return fork?.falling ? MathUtils.smoothstep(fork.after, 0.74, 1) : 0;
}

export function headRoom(camera, depth, footNdcY, minScreenY) {
  const topNdcY = 1 - minScreenY * 2;
  return Math.max(0, (topNdcY - footNdcY) * depth / camera.projectionMatrix.elements[5]);
}

const stopCrops = {
  garaj: [0.28, 0.56, 0.49, 0.91],
  mezarlik: [0.27, 0.55, 0.48, 0.79],
  fabrika: [0.80, 0.58, 0.36, 0.83],
  kopru: [0.46, 0.57, 0.51, 0.83],
  sahil: [0.405, 0.49, 0.75, 0.82],
  hastane: [0.68, 0.55, 0.52, 0.83],
  okul: [0.34, 0.55, 0.52, 0.83],
  pazar: [0.35, 0.55, 0.54, 0.83],
  istasyon: [0.70, 0.55, 0.54, 0.83],
  tunel: [0.56, 0.55, 0.54, 0.83],
  son: [0.38, 0.53, 0.65, 0.82]
};

// Farthest painted footing and horizon of each plate, measured from the top left.
const stopGround = {
  garaj: { foot: [0.24, 0.66], horizon: 0.50 },
  mezarlik: { foot: [0.41, 0.63], horizon: 0.48 },
  fabrika: { foot: [0.78, 0.68], horizon: 0.52 },
  kopru: { foot: [0.44, 0.655], horizon: 0.54 },
  sahil: { foot: [0.47, 0.62], horizon: 0.48 },
  hastane: { foot: [0.62, 0.63], horizon: 0.50 },
  okul: { foot: [0.43, 0.63], horizon: 0.50 },
  pazar: { foot: [0.45, 0.63], horizon: 0.49 },
  istasyon: { foot: [0.63, 0.63], horizon: 0.50 },
  tunel: { foot: [0.50, 0.62], horizon: 0.50 },
  son: { foot: [0.55, 0.61], horizon: 0.48 }
};
const heightAboveEye = 1.17;
const walkNear = 0.16;
export const WALK_LENGTH = 8.7;

export function stopHorizon(stop) {
  return (stopGround[stop] ?? stopGround.garaj).horizon;
}

export function stopCrop(stop) {
  return stopCrops[stop] ?? stopCrops.garaj;
}

export function platePoint(stop, x, y, aperture) {
  const [u, v, width, height] = stopCrop(stop);
  return [aperture.x + (x - u) / width * aperture.z, aperture.y + (1 - y - v) / height * aperture.w];
}

// The painted stop slides toward the rear as the minibus pulls in and drives away.
export function stopMotion(view) {
  const { phase, seconds } = view;
  if (phase === 'approach') {
    return { reveal: MathUtils.smoothstep(seconds, 0, 0.95), shift: 0.45 * (1 - MathUtils.smoothstep(seconds, 0, 0.92)) };
  }
  if (phase === 'road') {
    if (!view.leaving) return { reveal: 0, shift: 0 };
    const pull = MathUtils.clamp(seconds / 0.95, 0, 1);
    return { reveal: 1 - MathUtils.smoothstep(seconds, 0.15, 0.95), shift: -0.55 * pull * pull };
  }
  return { reveal: 1, shift: 0 };
}

function footing(camera, frame, depth) {
  projection.copy(frame.threshold).addScaledVector(frame.out, depth);
  projection.y -= 0.16;
  const distance = -aim.copy(projection).applyMatrix4(camera.matrixWorldInverse).z;
  projection.project(camera);
  return { distance, x: projection.x, y: projection.y };
}

// Bends the straight walk so its far end stands on the painted ground.
export function createWalk(camera, frame, stop, aperture, shift = 0) {
  const { foot, horizon } = stopGround[stop] ?? stopGround.garaj;
  const [x, y] = platePoint(stop, foot[0], foot[1], aperture);
  const [, skyline] = platePoint(stop, foot[0], horizon, aperture);
  const near = footing(camera, frame, walkNear);
  const far = footing(camera, frame, walkNear + WALK_LENGTH);
  const lens = 1.76 * camera.projectionMatrix.elements[5];
  return {
    near: 1 / near.distance, far: 1 / far.distance, lens,
    slide: -shift / stopCrop(stop)[2] * aperture.z * 2,
    shiftX: x * 2 - 1 - far.x, shiftY: y * 2 - 1 - far.y,
    grow: (skyline - y) * 2 * heightAboveEye - lens / far.distance
  };
}

const strides = { gulyabani: 6, itbarak: 7, hortlak: 9, carsamba: 13, karakoncolos: 11, alkarisi: 1 };

// Creatures lurch step by step, but every step is travelled: they never skip ground.
export function stalk(art, distance) {
  const count = strides[art] ?? 9;
  const walked = MathUtils.clamp(1 - distance, 0, 1) * count;
  if (count === 1) return { distance: 1 - walked, frame: 0 };
  const step = Math.min(count - 1, Math.floor(walked));
  return {
    distance: 1 - (step + MathUtils.smoothstep(walked - step, 0.1, 0.9)) / count,
    frame: step % 2
  };
}

export function bendWalk(walk, distance, screen) {
  const bend = MathUtils.clamp((walk.near - 1 / distance) / (walk.near - walk.far), 0, 1.1);
  screen.x += walk.shiftX * bend + walk.slide;
  screen.y += walk.shiftY * bend;
  return Math.max(0.1, 1 + walk.grow * bend * distance / walk.lens);
}

export function doorAperture(camera, frame, out, clearTop = 1) {
  const half = frame.model ? 0.575 : 1.07;
  projection.copy(frame.threshold).addScaledVector(frame.side, -half);
  projection.y += 0.84;
  const left = MathUtils.clamp((1 + projection.project(camera).x) / 2, 0.018, 0.982);
  projection.copy(frame.threshold).addScaledVector(frame.side, half);
  projection.y += 0.84;
  const right = MathUtils.clamp((1 + projection.project(camera).x) / 2, 0.018, 0.982);
  projection.copy(frame.threshold);
  projection.y += 0.03;
  const bottom = (1 + projection.project(camera).y) / 2;
  projection.copy(frame.threshold);
  projection.y += frame.model ? 1.59 : 2.24;
  const top = Math.min(clearTop, (1 + projection.project(camera).y) / 2);
  return out.set((left + right) / 2, (bottom + top) / 2, Math.abs(right - left), Math.abs(top - bottom));
}

export function canvasResolution(width, height) {
  const portrait = height > width;
  const scale = portrait ? 480 / width : 540 / height;
  return [Math.round(width * scale), Math.round(height * scale)];
}
