import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, TUNING } from '../src/sim.js';
import { ENDLESS, NIGHTS } from '../src/nights.js';
import { createRoute, WALKERS } from '../src/stops.js';
import { perfect, safeDoor } from './players.js';

// Drives until `until` holds and hands over the game with everything that happened so far.
function drive(options, until, policy = perfect) {
  const game = createGame(options);
  const log = [];
  for (let time = 0; time < 300 && game.state().phase !== 'result'; time += 0.05) {
    if (until(game.state(), log)) return { game, log };
    policy(game, game.state());
    log.push(...game.events.splice(0));
    game.step(0.05);
  }
  return { game, log };
}

const finish = (game, policy = perfect) => {
  const log = [];
  for (let time = 0; time < 300 && game.state().phase !== 'result'; time += 0.05) {
    policy(game, game.state());
    log.push(...game.events.splice(0));
    game.step(0.05);
  }
  return log;
};

const wait = (game, seconds) => {
  const log = [];
  for (let time = 0; time < seconds; time += 0.05) {
    game.step(0.05);
    log.push(...game.events.splice(0));
  }
  return log;
};

const choose = (game, road) => game.state().fork.left === road ? game.pressDoor() : game.pressLight();

test('A closed bridge is the end, an open one is a short cut, the long road adds a stop', () => {
  const seen = { closed: 0, open: 0 };
  for (let seed = 0; seed < 30; seed++) {
    // The first fork of the night is always closed, so every other seed looks at the second one.
    const reach = () => drive({ seed, night: 12 }, (state, log) =>
      state.fork && log.filter(event => event.type === 'turn').length === seed % 2).game;
    const { closed } = reach().state().fork;
    const [bridge, long, silent] = [reach(), reach(), reach()];
    const { stops, stopIndex } = long.state();
    choose(bridge, 'bridge');
    choose(long, 'long');
    wait(bridge, 3);
    wait(long, 3);
    assert.equal(long.state().ending, null);
    assert.equal(long.state().stops, stops + 1);
    assert.equal(long.route.length, stops + 1);
    assert.equal(long.legs.length >= stopIndex, true);
    assert.equal(bridge.state().ending, closed ? 'bridge' : null);
    assert.equal(bridge.state().stops, stops);
    // Nobody at the wheel means straight on, over the bridge.
    wait(silent, 8);
    if (closed) assert.equal(silent.state().ending, 'bridge');
    else assert.notEqual(silent.state().ending, 'bridge');
    seen[closed ? 'closed' : 'open']++;
    finish(long);
    assert.equal(long.state().ending, 'home');
    assert(long.state().complete);
  }
  assert(seen.closed > 5 && seen.open > 5, JSON.stringify(seen));
});

test('The extra stop never brings somebody who is already on the route', () => {
  for (let night = 12; night <= NIGHTS.length; night++) {
    for (let seed = 0; seed < 60; seed++) {
      const { stops, legs } = createRoute(seed, night, TUNING);
      const extras = legs.filter(leg => leg?.kind === 'fork').map(leg => leg.extra);
      const people = [...stops, ...extras].flatMap(stop => stop.arrivals.filter(actor => actor.kind === 'human').map(actor => actor.art));
      assert.equal(new Set(people).size, people.length, `night ${night} seed ${seed}`);
    }
  }
});

test('Right change keeps a rider aboard, wrong change or none loses them', () => {
  for (let seed = 0; seed < 30; seed++) {
    const reach = () => drive({ seed, night: 7 }, state => state.fare && !state.fare.old).game;
    const { fare, count } = reach().state();
    assert.equal(fare.options.filter(value => value === fare.change).length, 1);
    const [right, wrong, late] = [reach(), reach(), reach()];
    wait(right, 0.5);
    wait(wrong, 0.5);
    right.events.length = wrong.events.length = 0;
    right.pay(fare.options.indexOf(fare.change));
    wrong.pay(fare.options.findIndex(value => value !== fare.change));
    assert(wait(right, 0.2).some(event => event.type === 'paid') && right.state().count === count);
    wait(wrong, 0.2);
    assert.equal(wrong.state().count, count - 1);
    assert(!wrong.state().complete);
    assert(wait(late, 6).some(event => event.type === 'walkout'));
    assert.equal(finish(right).filter(event => event.type === 'walkout').length, 0);
  }
});

test('Old money always comes from something that is not a person', () => {
  let old = 0;
  for (let seed = 0; seed < 40; seed++) {
    const { game } = drive({ seed, night: 7 }, state => state.fare?.old, safeDoor);
    const { fare, aboard } = game.state();
    if (!fare) continue;
    old++;
    assert.notEqual(aboard.find(rider => rider.seat === fare.seat).kind, 'human');
    wait(game, 0.5);
    game.pay(0);
    assert(wait(game, 0.2).some(event => event.type === 'fooled'));
  }
  assert(old > 5);
});

test('What riders write is true, what is written from outside is not', () => {
  const seen = new Set();
  for (const night of [10, 11, 12, 14]) {
    for (let seed = 0; seed < 40; seed++) {
      drive({ seed, night }, state => {
        if (!state.note || state.phase !== 'road') return false;
        const { key, who, lie } = state.note;
        seen.add(key + lie);
        assert(WALKERS.includes(who) || !['breath', 'twice'].includes(key));
        return false;
      });
    }
  }
  assert([...seen].some(key => key.endsWith('true')) && [...seen].some(key => key.endsWith('false')), [...seen].join());
});

test('Braking with the other 17 close behind is the end, waiting for it to fall back is not', () => {
  for (let seed = 0; seed < 30; seed++) {
    const reach = () => drive({ seed, night: 13 }, state => state.tail && state.count).game;
    const [brake, patient] = [reach(), reach()];
    brake.tapSeat(brake.state().aboard[0].seat);
    wait(brake, 0.2);
    assert.equal(brake.state().ending, 'tail');
    finish(patient);
    assert.equal(patient.state().ending, 'home');
  }
});

test('It closes in and falls back without a jump', () => {
  for (let seed = 0; seed < 20; seed++) {
    const { game } = drive({ seed, night: 13 }, (state, log) => log.some(event => event.type === 'tail'));
    let last = game.view().tail?.gap ?? 0;
    let top = last;
    for (let time = 0; time < 5 && game.view().tail; time += TUNING.fixedStep) {
      game.step(TUNING.fixedStep);
      const gap = game.view().tail?.gap ?? 0;
      assert(Math.abs(gap - last) < 0.05, `${last} ${gap}`);
      last = gap;
      top = Math.max(top, gap);
    }
    assert(top > 0.9);
  }
});

test('The silent run has no radio, no less danger, and can still be finished', () => {
  for (const night of [1, 7, 12, 14]) {
    for (let seed = 0; seed < 12; seed++) {
      const { calls } = createRoute(seed, night, TUNING, 0, true);
      assert(calls.every(call => !call));
      const { game, log } = drive({ seed, night, silent: true }, () => false);
      assert(game.state().passed && game.state().complete, `night ${night} seed ${seed}`);
      assert(!log.some(event => event.type === 'radio'));
      const masher = drive({ seed, night, silent: true }, () => false, current => {
        current.pressDoor();
        current.pressLight();
        current.pay(1);
      }).game;
      assert(!masher.state().passed);
    }
  }
});

test('Everybody who gets home is counted by name', () => {
  for (const night of [3, 12, ENDLESS]) {
    const { game } = drive({ seed: 5, night }, () => false);
    const { delivered, humansHome } = game.state();
    assert.equal(delivered.length, humansHome);
    assert(delivered.every(name => WALKERS.includes(name)));
  }
});
