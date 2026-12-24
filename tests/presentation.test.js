import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { canvasResolution, doorAperture, frameDoor, headRoom, stopCrop } from '../src/framing.js';
import { mirrorHeadRows } from '../src/mirror.js';
import { hideDriverSeat } from '../src/cabin.js';

const cabinFrame = {
  model: true,
  threshold: new Vector3(0.953, 0, -1.305),
  driver: new Vector3(-0.45, 1.45, -1.55),
  out: new Vector3(1, 0, 0),
  side: new Vector3(0, 0, 1)
};

test('Wide framing places the door to the right of the mirror and keeps the wheel in view', () => {
  const camera = new PerspectiveCamera(64, 1280 / 720, 0.045, 72);
  frameDoor(camera, cabinFrame, false);
  const leftJamb = new Vector3(0.953, 0.82, -1.88).project(camera);
  const rightJamb = new Vector3(0.953, 0.82, -0.73).project(camera);
  const wheel = new Vector3(-0.45, 0.863, -1.773).project(camera);
  assert(leftJamb.x > 0 && rightJamb.x < 1);
  assert(wheel.x < 0 && wheel.x > -1 && wheel.y < 0 && wheel.y > -1);
});

test('Portrait headroom leaves a margin below the mirror at the threshold', () => {
  const camera = new PerspectiveCamera(75, 390 / 844, 0.045, 72);
  frameDoor(camera, cabinFrame, true);
  const foot = new Vector3(1.11, -0.16, -1.305);
  const footNdcY = foot.clone().project(camera).y;
  const depth = -foot.clone().applyMatrix4(camera.matrixWorldInverse).z;
  const gapBelowMirror = 0.284;
  const maxHeight = headRoom(camera, depth, footNdcY, gapBelowMirror);
  const topNdcY = footNdcY + maxHeight * camera.projectionMatrix.elements[5] / depth;
  assert(maxHeight > 1.3);
  assert(Math.abs((1 - topNdcY) / 2 - gapBelowMirror) < 1e-8);
});

test('Portrait mirror head sizes clear the minimums and ignore invisible riders', () => {
  const board = [{ kind: 'human' }, null, null, { kind: 'absent' }, null, null, { kind: 'reversed' }];
  const [front, rear] = mirrorHeadRows(board, 153.6);
  assert.equal(front.seat, 0);
  assert.equal(rear.seat, 6);
  assert(front.headHeight >= 28);
  assert(rear.headHeight >= 17);
  assert.equal(mirrorHeadRows(board, 153.6).length, 2);
});

test('Canvas resolution uses 540 landscape rows and 480 portrait columns', () => {
  assert.deepEqual(canvasResolution(1280, 720), [960, 540]);
  assert.deepEqual(canvasResolution(390, 844), [480, 1039]);
});

test('Stop crops retain their landmark pairs within the visible portrait doorway', () => {
  const camera = new PerspectiveCamera(75, 390 / 844, 0.045, 72);
  frameDoor(camera, cabinFrame, true);
  const opening = doorAperture(camera, cabinFrame, new Vector4(), 0.715);
  const landmarks = {
    garaj: [[0.196, 0.47]],
    mezarlik: [[0.125, 0.35], [0.296, 0.57]],
    fabrika: [[0.80, 0.88], [0.79, 0.53]],
    kopru: [[0.431, 0.67]],
    sahil: [[0.143, 0.63], [0.58, 0.19]]
  };
  for (const [stop, points] of Object.entries(landmarks)) {
    const [u, v, width, height] = stopCrop(stop);
    for (const [landmarkX, landmarkY] of points) {
      const x = opening.x + opening.z * ((landmarkX - u) / width);
      const y = opening.y + opening.w * ((landmarkY - v) / height);
      assert(Math.abs(x - opening.x) < opening.z / 2, stop);
      assert(Math.abs(y - opening.y) < opening.w / 2, stop);
    }
  }
});

test('The dedicated driver seat hides as a node and the legacy seat is removed from cabin geometry', () => {
  const Seat_Driver = new Group();
  hideDriverSeat({ Seat_Driver });
  assert.equal(Seat_Driver.visible, false);

  const cabin = new Group();
  const seat = new Mesh(new BoxGeometry(0.45, 0.8, 0.4));
  seat.position.set(-0.46, 0.62, -1.47);
  seat.geometry.clearGroups();
  const floor = new Mesh(new BoxGeometry(1.88, 0.01, 4.55));
  floor.position.y = -0.03;
  floor.geometry.clearGroups();
  const floorFaces = floor.geometry.index.count;
  cabin.add(seat, floor);
  cabin.updateMatrixWorld(true);
  hideDriverSeat({ Seat_Driver: null, Cabin: cabin });
  assert.equal(seat.geometry.index.count, 0);
  assert.equal(floor.geometry.index.count, floorFaces);
});
