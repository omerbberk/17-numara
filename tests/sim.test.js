import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, TUNING } from '../src/sim.js';
import { NIGHTS, nightRules } from '../src/nights.js';
import { createRoute, HUNTERS, LOCATIONS } from '../src/stops.js';

const BLINK = nightRules(1).blinkEvery;
const stopsOf = (seed, night = 1) => createRoute(seed, night, TUNING).stops;

function play(seed, policy, dt = 0.05, startStop = 1, night = 1) {
  const game = createGame({ seed, startStop, night });
  for (let time = 0; time < 260; time += dt) {
    const state = game.state();
    if (state.phase === 'result') return state;
    policy(game, state);
    game.events.length = 0;
    game.step(dt);
  }
  assert.fail('Run timed out: ' + JSON.stringify(game.state()));
}

function safeDoor(game, state) {
  const waiting = state.outside.some(actor => actor.kind !== 'hunter');
  if (state.canLight && (state.lampOut || waiting && state.outside.some(actor =>
    actor.kind === 'hunter' && actor.distance < 0.35))) game.pressLight();
  if (state.prying || state.doorOpen && !waiting && !game.view().calm) game.pressDoor();
}

function perfect(game, state) {
  const imposter = state.aboard.find(rider => rider.kind !== 'human');
  if (imposter && state.phase === 'road') game.tapSeat(imposter.seat);
  safeDoor(game, state);
}

test('Every night can be finished with everyone aboard, over 200 seeds each', () => {
  for (let night = 1; night <= NIGHTS.length; night++) {
    for (let seed = 0; seed < 200; seed++) {
      const state = play(seed, perfect, 0.05, 1, night);
      assert.equal(state.ending, 'home', `night ${night} seed ${seed}`);
      assert.equal(state.humansHome, state.humansPossible, `night ${night} seed ${seed}`);
      assert(state.passed);
    }
  }
});

test('Nights only get longer and faster', () => {
  for (let night = 1; night < NIGHTS.length; night++) {
    const [now, next] = [NIGHTS[night - 1], NIGHTS[night]];
    assert(next.stops.length > now.stops.length);
    assert(next.margin < now.margin);
    assert(next.blinkEvery <= now.blinkEvery);
    if (now.pry && next.pry) assert(next.pryLength < now.pryLength);
    if (now.lamp && next.lamp) assert(next.lampLimit < now.lampLimit);
  }
});

test('Letting go of the door on the road, the lamp or the headlights has a price', () => {
  const lazy = { pry: 0, lamp: 0, flash: 0 };
  for (let seed = 0; seed < 40; seed++) {
    const noPry = play(seed, (game, state) => { if (!state.prying) perfect(game, state); }, 0.05, 1, 3);
    if (noPry.ending === 'door') lazy.pry++;
    const events = [];
    play(seed, (game, state) => {
      events.push(...game.events.map(event => event.type));
      if (!state.lampOut) perfect(game, state);
    }, 0.05, 1, 4);
    if (events.includes('visitor')) lazy.lamp++;
    const noFlash = play(seed, (game, state) => perfect({ ...game, pressLight() {} }, state), 0.05, 1, 2);
    if (noFlash.ending === 'door') lazy.flash++;
  }
  assert.deepEqual(lazy, { pry: 40, lamp: 40, flash: 40 });
});

test('Mashing the door never reaches dawn, whatever the seed or the rhythm', () => {
  for (let night = 1; night <= NIGHTS.length; night++) {
    for (let seed = 0; seed < 60; seed++) {
      for (const dt of [0.02, 0.05, 0.13]) {
        const state = play(seed, game => { game.pressDoor(); game.pressLight(); }, dt, 1, night);
        assert(!state.passed, `night ${night} seed ${seed}`);
        assert.notEqual(state.ending, 'home', `night ${night} seed ${seed}`);
      }
    }
  }
});

test('The garage door closes on the first press and something else takes the seat', () => {
  const game = createGame({ seed: 123 });
  game.step(TUNING.roadEmpty + TUNING.approach + TUNING.opening);
  assert(game.view().coming);
  assert(game.pressDoor());
  assert.equal(game.state().phase, 'closing');
  assert.equal(game.state().count, 0);
  game.step(TUNING.closing);
  assert.equal(game.state().phase, 'road');
  assert.deepEqual(game.state().aboard.map(rider => rider.kind), ['absent']);
  assert.equal(game.state().count, 1);
});

test('Shutting out only a creature lets nothing aboard', () => {
  const game = createGame({ seed: 123, startStop: 2 });
  game.step(TUNING.approach + TUNING.opening);
  while (game.state().outside.some(actor => actor.kind === 'human')) game.step(TUNING.fixedStep);
  assert(game.pressDoor());
  game.step(TUNING.closing);
  assert.deepEqual(game.state().aboard.map(rider => rider.kind), ['human']);
});

test('A door press during the brake is kept and closes the door right after it', () => {
  const game = createGame({ seed: 123, startStop: 2 });
  game.step(TUNING.approach + TUNING.opening);
  while (!game.state().count) game.step(TUNING.fixedStep);
  assert(game.tapSeat(game.state().aboard[0].seat));
  assert(game.pressDoor());
  assert.equal(game.state().phase, 'open');
  game.step(TUNING.ejectLength + TUNING.fixedStep);
  assert.equal(game.state().phase, 'closing');
});

test('Closing early leaves distant figures on the pavement instead of on the glass', () => {
  const game = createGame({ seed: 123, startStop: 2 });
  game.step(TUNING.approach + TUNING.opening + 0.3);
  assert(game.pressDoor());
  assert(game.events.some(event => event.type === 'left' && event.left === 1));
  game.step(TUNING.closing);
  assert.equal(game.view().windowHunter, null);
  assert.equal(game.view().glassHit, -1);
  assert(game.view().outside.every(actor => !actor.near && actor.distance > 0.5));
  assert(!game.events.some(event => event.type === 'window'));
});

test('Riders are in sight while the door is still opening', () => {
  for (const startStop of [2, 3]) {
    const game = createGame({ seed: 123, startStop });
    game.step(TUNING.approach + TUNING.opening / 2);
    assert.equal(game.view().phase, 'opening');
    assert(game.view().outside.some(actor => actor.kind === 'human'));
    assert(!game.view().outside.some(actor => actor.kind === 'hunter'));
  }
});

test('Inaction leads to the first hunter at the cemetery', () => {
  const state = play(3, () => {});
  assert.equal(state.stopIndex, 1);
  assert.equal(state.ending, 'door');
});

test('Safely handling the door while ignoring the mirror still loses', () => {
  for (const seed of [1, 4, 13, 92]) assert.equal(play(seed, safeDoor).ending, 'mirror');
});

test('Dropping a human decrements the count and affects the final tally', () => {
  let removed = false;
  const state = play(123, (game, snapshot) => {
    if (!removed && snapshot.aboard.length && snapshot.phase === 'road') {
      assert(game.tapSeat(snapshot.aboard[0].seat));
      assert.equal(game.state().count, snapshot.count - 1);
      removed = true;
    }
    perfect(game, game.state());
  });
  assert(removed);
  assert.equal(state.humansHome, state.humansPossible - 1);
});

test('An ejected imposter disappears and stops advancing despite another blink', () => {
  const game = createGame({ seed: 123, startStop: 3 });
  game.step(1 + TUNING.opening + TUNING.walkMax);
  assert.equal(game.state().count, 2);
  const rear = game.state().aboard.find(rider => rider.kind === 'absent');
  assert(rear.seat >= 6);
  assert(game.pressDoor());
  game.step(TUNING.closing + BLINK);
  const moved = game.state().aboard.find(rider => rider.kind === 'absent');
  assert(moved.seat >= 3 && moved.seat < 6);
  game.step(TUNING.blinkLength + TUNING.handDelay);
  assert(game.events.some(event => event.type === 'hand'));
  assert(game.tapSeat(moved.seat));
  assert.equal(game.state().count, 1);
  game.step(TUNING.ejectLength + BLINK);
  assert.deepEqual(game.state().aboard.map(rider => rider.kind), ['human']);
  assert.equal(game.state().ending, null);
});

test('The door control works only when fully open', () => {
  const game = createGame({ seed: 123, startStop: 2 });
  assert(!game.pressDoor());
  game.step(TUNING.approach + TUNING.opening - TUNING.fixedStep);
  assert.equal(game.state().phase, 'opening');
  assert(!game.pressDoor());
  game.step(TUNING.fixedStep);
  assert(game.pressDoor());
  assert(!game.pressDoor());
});

test('Seed and night fix the route, and creatures come from the whole pool without repeats', () => {
  const seen = new Set();
  for (let night = 1; night <= NIGHTS.length; night++) {
    for (let seed = 0; seed < 60; seed++) {
      const route = createRoute(seed, night, TUNING);
      assert.deepEqual(route, createRoute(seed, night, TUNING));
      const arts = route.stops.flatMap(stop => stop.arrivals.filter(actor => actor.kind === 'hunter').map(actor => actor.art));
      arts.forEach((art, index) => assert.notEqual(art, arts[index + 1]));
      if (seed < 60 && night === 1) arts.slice(0, 1).forEach(art => seen.add(art));
      for (const [index, stop] of route.stops.entries()) {
        assert(LOCATIONS.includes(stop.kind));
        if (!stop.calm) assert.notEqual(stop.kind, route.stops[index + 1]?.kind);
      }
      assert.equal(route.legs[0], null);
      assert.equal(route.legs.filter(leg => leg?.kind === 'pry').length, route.rules.pry);
      assert.equal(route.legs.filter(leg => leg?.kind === 'lamp').length, route.rules.lamp);
    }
  }
  assert.deepEqual([...seen].sort(), [...HUNTERS].sort());
});

test('A creature behind the riders leaves at least the margin of its night', () => {
  for (let night = 1; night <= NIGHTS.length; night++) {
    for (let seed = 0; seed < 60; seed++) {
      for (const stop of stopsOf(seed, night)) {
        const hunter = stop.arrivals.find(actor => actor.kind === 'hunter');
        const last = Math.max(...stop.arrivals.filter(actor => actor.kind !== 'hunter').map(actor => actor.arrival));
        if (!hunter || !Number.isFinite(last)) continue;
        const held = hunter.arrival < last ? TUNING.flashLength : 0;
        assert(hunter.arrival + held - last > nightRules(night).margin - 1e-9 || held && hunter.arrival + held - last > 1);
      }
    }
  }
});

test('Headlights hold a creature in place and run out', () => {
  const game = createGame({ seed: 123, startStop: 2, night: 2 });
  game.step(TUNING.approach + TUNING.opening + 2);
  const before = game.state().outside.find(actor => actor.kind === 'hunter').distance;
  assert(game.pressLight());
  assert(!game.pressLight());
  game.step(TUNING.flashLength - 0.02);
  const held = game.state().outside.find(actor => actor.kind === 'hunter').distance;
  assert(Math.abs(held - before) < 0.01);
  assert.equal(game.state().flashes, nightRules(2).flashes - 1);
});

test('A copy boards with the face of somebody who already sits inside', () => {
  let copies = 0;
  for (let seed = 0; seed < 60; seed++) {
    play(seed, (game, state) => {
      for (const { kind, art } of game.view().board.filter(Boolean)) {
        if (kind !== 'copy') continue;
        copies++;
        assert(game.view().board.some(rider => rider?.kind === 'human' && rider.art === art));
      }
      perfect(game, state);
    }, 0.05, 1, 5);
  }
  assert(copies > 0);
});

test('Nobody on the route is the same person twice', () => {
  for (let night = 1; night <= NIGHTS.length; night++) {
    for (let seed = 0; seed < 100; seed++) {
      const people = stopsOf(seed, night).flatMap(stop =>
        stop.arrivals.filter(actor => actor.kind === 'human').map(actor => actor.art));
      assert.equal(new Set(people).size, people.length, `night ${night} seed ${seed}`);
    }
  }
});

test('Pressing the door just before a hunter arrives saves the driver', () => {
  const game = createGame({ seed: 123, startStop: 2 });
  const hunter = stopsOf(123)[1].arrivals[1];
  game.step(TUNING.approach + TUNING.opening + hunter.arrival - 0.05);
  assert(game.pressDoor());
  game.step(TUNING.closing);
  assert.equal(game.state().ending, null);
  assert.equal(game.state().phase, 'road');
  assert.equal(game.view().windowHunter, hunter.art);
});

test('16 ms and 200 ms steps yield the same outcomes with the same play', () => {
  for (const seed of [0, 12, 123]) {
    assert.deepEqual(play(seed, perfect, 0.016), play(seed, perfect, 0.2));
    assert.deepEqual(play(seed, perfect, 0.016, 1, 7), play(seed, perfect, 0.2, 1, 7));
    assert.deepEqual(play(seed, safeDoor, 0.016), play(seed, safeDoor, 0.2));
  }
});

test('Elapsed simulation time is independent of how steps are partitioned', () => {
  const small = createGame({ seed: 123 });
  const large = createGame({ seed: 123 });
  for (let i = 0; i < 375; i++) small.step(0.016);
  for (let i = 0; i < 30; i++) large.step(0.2);
  assert.deepEqual(small.state(), large.state());
  assert.deepEqual(small.events, large.events);
});

test('The old seat still ejects the moved imposter during the grace period', () => {
  const game = createGame({ seed: 123, startStop: 3 });
  game.step(TUNING.approach + TUNING.opening + TUNING.walkMax);
  const original = game.state().aboard.find(rider => rider.kind === 'absent').seat;
  assert(game.pressDoor());
  game.step(TUNING.closing + BLINK + TUNING.mirrorGrace);
  assert(!game.state().aboard.some(rider => rider.seat === original && rider.kind === 'absent'));
  assert(game.tapSeat(original));
  assert.equal(game.state().count, 1);
  assert(game.state().aboard.every(rider => rider.kind === 'human'));
});

test('The previous seat no longer targets the imposter after the grace period', () => {
  const game = createGame({ seed: 123, startStop: 3 });
  game.step(TUNING.approach + TUNING.opening + TUNING.walkMax);
  const original = game.state().aboard.find(rider => rider.kind === 'absent').seat;
  assert(game.pressDoor());
  game.step(TUNING.closing + BLINK + TUNING.mirrorGrace + TUNING.fixedStep);
  assert(!game.tapSeat(original));
  assert(game.state().aboard.some(rider => rider.kind === 'absent'));
});

test('The grace period protects the human swapped into the old seat', () => {
  const game = createGame({ seed: 123 });
  for (let tick = 0; tick < 8000; tick++) {
    const state = game.state();
    if (state.phase === 'road' && state.stopIndex === 2) break;
    safeDoor(game, state);
    game.step(0.01);
  }
  game.step(2 * BLINK);
  const before = game.state();
  assert(before.aboard.some(rider => rider.seat === 3 && rider.kind === 'human'));
  assert(before.aboard.some(rider => rider.seat === 0 && rider.kind === 'absent'));
  assert(game.tapSeat(3));
  assert(game.state().aboard.every(rider => rider.kind === 'human'));
  assert.equal(game.state().count, before.count - 1);
});

test('A loss holds black for 100 ms and keeps the face for another 800 ms', () => {
  const game = createGame({ seed: 123, startStop: 2 });
  const hunter = stopsOf(123)[1].arrivals[1];
  while (game.state().phase !== 'strike') {
    assert(game.view().time < TUNING.approach + TUNING.opening + hunter.arrival + TUNING.fixedStep);
    game.step(TUNING.fixedStep);
  }
  game.step(TUNING.strikeDark - TUNING.fixedStep);
  assert(!game.events.some(event => event.type === 'reveal'));
  game.step(TUNING.fixedStep);
  assert(game.events.some(event => event.type === 'reveal'));
  game.step(TUNING.strikeLength - TUNING.fixedStep);
  assert.equal(game.state().phase, 'strike');
  game.step(TUNING.fixedStep);
  assert.equal(game.state().phase, 'result');
  assert.equal(game.view().face, 'yuz-' + hunter.art);
});

test('The final door opens before passengers walk out one by one, and the last rider looks back', () => {
  const game = createGame({ seed: 123, startStop: 3 });
  for (let i = 0; i < 1300 && game.state().phase !== 'dawn'; i++) {
    perfect(game, game.state());
    game.step(0.05);
  }
  assert.equal(game.state().phase, 'dawn');
  assert(!game.state().doorOpen);
  game.step(TUNING.opening);
  assert(game.state().doorOpen);
  assert.equal(game.state().humansHome, 0);

  while (!game.view().departures.some(rider => rider.last)) {
    assert(game.state().phase === 'dawn');
    const previousHome = game.state().humansHome;
    game.step(TUNING.fixedStep);
    assert(game.state().humansHome - previousHome <= 1);
  }
  assert.equal(game.state().humansHome, game.state().humansPossible);
  assert(game.state().doorOpen);
  assert(!game.view().departures.find(rider => rider.last).glancing);
  game.step(TUNING.dawnGlance);
  assert(game.view().departures.find(rider => rider.last).glancing);
  game.step(TUNING.dawnGlanceEnd - TUNING.dawnGlance);
  assert(!game.view().departures.find(rider => rider.last).glancing);
  game.step(TUNING.dawnWalk - TUNING.dawnGlanceEnd + TUNING.fixedStep);
  assert.equal(game.state().ending, 'home');
});
