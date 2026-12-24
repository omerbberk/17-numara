import { Vector3 } from 'three';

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
