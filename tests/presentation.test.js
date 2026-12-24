import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { frameDoor, headRoom } from '../src/framing.js';
import { mirrorHeadRows } from '../src/mirror.js';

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
