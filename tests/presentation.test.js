import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { bendWalk, canvasResolution, createWalk, doorAperture, frameDoor, headRoom, stalk, stopCrop, WALK_LENGTH } from '../src/framing.js';
import { HUNTERS, LOCATIONS, REVERSED, WALKERS } from '../src/stops.js';
import { mirrorHeadRows } from '../src/mirror.js';
import { hideDriverSeat } from '../src/cabin.js';
import { CLUES, SECRET } from '../src/story.js';
import { ITEMS } from '../src/sim.js';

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
    sahil: [[0.143, 0.63], [0.58, 0.19]],
    hastane: [[0.875, 0.44], [0.85, 0.72]],
    okul: [[0.18, 0.60], [0.265, 0.75]],
    pazar: [[0.19, 0.58]],
    istasyon: [[0.90, 0.40], [0.77, 0.75]],
    tunel: [[0.66, 0.60], [0.50, 0.53]]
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

test('Walkers keep their feet on the painted ground at every stop and in both framings', () => {
  // Painted walkable band of each plate: far edge and door edge, from the top.
  const bands = {
    garaj: [0.63, 0.97], mezarlik: [0.60, 0.97], fabrika: [0.63, 0.97],
    kopru: [0.60, 0.97], sahil: [0.58, 0.97], son: [0.56, 0.97], hastane: [0.58, 0.97], okul: [0.58, 0.97],
    pazar: [0.58, 0.97], istasyon: [0.58, 0.97], tunel: [0.58, 0.97]
  };
  for (const portrait of [false, true]) {
    const camera = new PerspectiveCamera(64, portrait ? 480 / 1039 : 960 / 540, 0.045, 72);
    frameDoor(camera, cabinFrame, portrait);
    const opening = doorAperture(camera, cabinFrame, new Vector4(), portrait ? 0.715 : 1);
    for (const [stop, [far, near]] of Object.entries(bands)) {
      const walk = createWalk(camera, cabinFrame, stop, opening);
      const [, , , height] = stopCrop(stop);
      let lastFoot = 0;
      let lastSize = 0;
      for (let distance = 1; distance >= 0; distance -= 0.05) {
        const foot = cabinFrame.threshold.clone().addScaledVector(cabinFrame.out, 0.16 + distance * WALK_LENGTH);
        foot.y -= 0.16;
        const depth = -foot.clone().applyMatrix4(camera.matrixWorldInverse).z;
        foot.project(camera);
        const size = bendWalk(walk, depth, foot) * walk.lens / depth;
        const plateY = 1 - (stopCrop(stop)[1] + ((foot.y + 1) / 2 - opening.y) / opening.w * height);
        assert(plateY >= far && plateY <= near, `${stop} ${portrait} ${distance.toFixed(2)} ${plateY.toFixed(3)}`);
        assert(plateY > lastFoot && size > lastSize, `${stop} must approach steadily`);
        [lastFoot, lastSize] = [plateY, size];
      }
    }
  }
});

test('Creatures never skip ground: every frame of the walk is a small step forward', () => {
  // Three seconds is the shortest walk in the game.
  const frames = 3 * 60;
  for (const art of HUNTERS) {
    let last = stalk(art, 1).distance;
    assert.equal(last, 1);
    for (let frame = 1; frame <= frames; frame++) {
      const { distance } = stalk(art, 1 - frame / frames);
      assert(distance <= last + 1e-9, art + ' walks backward');
      assert(last - distance < 0.013, `${art} jumps ${(last - distance).toFixed(3)}`);
      last = distance;
    }
    assert(Math.abs(last) < 1e-9);
  }
});

test('Every character and place has all of its drawings', () => {
  const files = new Set(readdirSync(new URL('../public/art/', import.meta.url)));
  const needed = [
    ...WALKERS, ...WALKERS.map(art => 'arka-' + art), ...REVERSED.map(art => 'ters-' + art),
    ...HUNTERS.flatMap(art => [art, 'cam-' + art, 'yuz-' + art]), 'yuz-yok',
    ...LOCATIONS.map(kind => 'durak-' + kind), 'kapak', 'el-para', 'el-izi', 'parmak',
    ...CLUES, SECRET, ...ITEMS.map(item => 'esya-' + item), 'esya-nazar-kirik'
  ];
  assert.deepEqual(needed.filter(name => !files.has(name + '.webp')), []);
});

test('Shader sources avoid the words reserved by GLSL ES 3.00', () => {
  const reserved = ['patch', 'sample', 'smooth', 'flat', 'filter', 'common', 'partition', 'active', 'input', 'output',
    'resource', 'coherent', 'volatile', 'restrict', 'readonly', 'writeonly', 'subroutine', 'template', 'this', 'half', 'fixed',
    'superp', 'sizeof', 'cast', 'namespace', 'using', 'union', 'enum', 'typedef', 'class', 'inline', 'interface', 'goto'];
  const declaration = new RegExp(`\\b(?:float|int|bool|vec[234]|mat[234])\\s+(${reserved.join('|')})\\b(?!\\s*\\()`);
  const folder = new URL('../src/', import.meta.url);
  for (const name of readdirSync(folder).filter(name => name.endsWith('.js'))) {
    const source = readFileSync(new URL(name, folder), 'utf8');
    for (const [shader] of source.matchAll(/`[^`]*`/g)) assert.doesNotMatch(shader, declaration, name);
  }
});
