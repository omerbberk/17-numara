import { MathUtils, Vector3 } from 'three';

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
  son: [0.38, 0.53, 0.65, 0.82]
};

export function stopCrop(stop) {
  return stopCrops[stop] ?? stopCrops.garaj;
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
