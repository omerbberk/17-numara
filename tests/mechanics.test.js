import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ITEMS, TUNING } from '../src/sim.js';
import { DAILY, dailySeed, dayNumber, ENDLESS, hintNight, NIGHTS } from '../src/nights.js';
import { createRoute } from '../src/stops.js';
import { CLUES, FOUND_AFTER } from '../src/story.js';
import { strings } from '../src/strings.js';
import { perfect } from './players.js';

const nights = [...NIGHTS.keys()].map(index => index + 1);

function run(options, policy, until = () => false, step = 0.05) {
  const game = createGame(options);
  const log = [];
  for (let time = 0; time < 300; time += step) {
    const state = game.state();
    log.push(...game.events.splice(0));
    if (state.phase === 'result' || until(state, game, log)) break;
    policy(game, state);
    game.step(step);
  }
  log.push(...game.events.splice(0));
  return { game, log, state: game.state() };
}

const lost = game => game.view().losses.some(Boolean);

// Plays well until a stranger of this kind stands on the road.
function meet(who, options = {}) {
  for (let seed = 0; seed < 200; seed++) {
    const night = 6;
    if (!createRoute(seed, night, TUNING).legs.some(leg => leg?.who === who)) continue;
    const found = run({ seed, night, ...options }, perfect, state => state.ahead?.who === who);
    if (found.state.ahead?.who === who) return found;
  }
  return assert.fail('no ' + who);
}

test('A rider who rang gets off alone when the door stays open long enough', () => {
  let bells = 0;
  for (let seed = 0; seed < 40; seed++) {
    const { game, state } = run({ seed, night: 3 }, perfect, state => state.alighting && state.phase === 'open');
    if (!state.alighting) continue;
    bells++;
    const { standing, board } = game.view();
    assert.equal(board[standing].kind, 'human');
    const { count, humansHome } = state;
    while (game.state().alighting) game.step(TUNING.fixedStep);
    assert.equal(game.state().humansHome, humansHome + 1);
    assert.equal(game.state().count, count - 1);
    assert.equal(game.view().standing, -1);
    assert(game.view().departures.some(rider => rider.kind === 'human' && !rider.last));
  }
  assert.equal(bells, 40);
});

test('Closing the door on a rider who rang leaves something else in the seat', () => {
  const { game } = run({ seed: 5, night: 3 }, perfect, state => state.alighting && state.phase === 'open');
  assert(!lost(game));
  const seat = game.view().standing;
  assert(game.pressDoor());
  assert.equal(game.state().aboard.find(rider => rider.seat === seat).kind, 'absent');
  assert(game.events.some(event => event.type === 'missed'));
  assert(lost(game));
});

test('Sometimes the bell rings and nobody stands up', () => {
  let empty = 0;
  for (let seed = 0; seed < 30; seed++) {
    const { log, state } = run({ seed, night: 3 }, perfect);
    assert.equal(log.filter(event => event.type === 'bell').length, 2);
    empty += log.filter(event => event.type === 'bell' && !event.real).length;
    assert(state.complete);
  }
  assert.equal(empty, 30);
});

test('Stopping for a person takes them aboard, the horn leaves them behind', () => {
  const stopped = meet('human').game;
  const before = stopped.state();
  stopped.step(TUNING.aheadGuard);
  assert(stopped.pressDoor());
  stopped.step(TUNING.aheadAfter + 0.1);
  assert.equal(stopped.state().aboard.length, before.aboard.length + 1);
  assert(!lost(stopped));

  const passed = meet('human').game;
  passed.step(TUNING.aheadGuard);
  assert(passed.pressLight());
  assert(lost(passed));
});

test('The horn drives a creature off the road, stopping or waiting ends the night', () => {
  const horn = meet('hunter').game;
  horn.step(TUNING.aheadGuard);
  assert(horn.pressLight());
  horn.step(TUNING.aheadAfter + 0.1);
  assert.equal(horn.state().ending, null);
  assert.equal(horn.view().ahead, null);

  const stop = meet('hunter').game;
  stop.step(TUNING.aheadGuard);
  assert(stop.pressDoor());
  stop.step(1);
  assert.equal(stop.state().ending, 'road');

  const wait = meet('hunter').game;
  wait.step(4);
  assert.equal(wait.state().ending, 'late');
});

test('Whoever hides their face on the road ends up on a seat unless the horn sounds', () => {
  const stop = meet('reversed').game;
  stop.step(TUNING.aheadGuard);
  stop.pressDoor();
  stop.step(TUNING.aheadAfter + 0.1);
  assert(stop.state().aboard.some(rider => rider.kind === 'reversed'));

  const horn = meet('reversed').game;
  const { aboard } = horn.state();
  horn.step(TUNING.aheadGuard);
  horn.pressLight();
  horn.step(TUNING.aheadAfter + 0.1);
  assert.equal(horn.state().aboard.length, aboard.length);
});

test('A figure on the road never jumps toward the windshield', () => {
  for (const who of ['human', 'hunter', 'reversed']) {
    for (const press of ['pressDoor', 'pressLight']) {
      const { game } = meet(who);
      let last = game.view().ahead.distance;
      for (let frame = 0; frame < 300 && game.view().ahead; frame++) {
        if (frame === 50) game[press]();
        game.step(1 / 60);
        const next = game.view().ahead?.distance;
        if (next === undefined) break;
        assert(next <= last + 1e-9 && last - next < 0.34, `${who} ${press} ${(last - next).toFixed(2)}`);
        last = next;
      }
    }
  }
});

test('Seats and the route stand still while somebody is on the road or the engine is dead', () => {
  for (const [night, key] of [[6, 'ahead'], [8, 'stall']]) {
    const { game } = run({ seed: 4, night }, perfect, state => state[key]);
    const { seconds, stopIndex } = game.view();
    game.step(1);
    assert.equal(game.view().seconds, seconds);
    assert.equal(game.view().stopIndex, stopIndex);
    assert(!game.tapSeat(0) || key === 'stall');
  }
});

test('The engine starts only in the green, mashing floods it and waiting is fatal', () => {
  for (let seed = 0; seed < 40; seed++) {
    const start = () => run({ seed, night: 8 }, perfect, state => state.stall).game;
    const mash = start();
    while (mash.state().stall && !mash.state().ending) {
      mash.pressDoor();
      mash.step(0.05);
      assert(!mash.events.splice(0).some(event => event.type === 'started'));
    }
    assert.equal(mash.state().ending, 'stall');

    const wait = start();
    let near = 0;
    while (!wait.state().ending) {
      wait.step(0.05);
      for (const event of wait.events.splice(0)) {
        if (event.type !== 'knock') continue;
        assert(event.near > near);
        near = event.near;
      }
    }
    assert.equal(wait.state().ending, 'stall');
    assert(near > 0.6);

    const { state } = run({ seed, night: 8 }, perfect);
    assert.equal(state.ending, 'home');
  }
});

test('No item makes mashing a way through any night', () => {
  for (const night of [...nights, ENDLESS, DAILY]) {
    for (const item of ITEMS) {
      for (let seed = 0; seed < 12; seed++) {
        const { state } = run({ seed, night, item }, game => {
          game.pressDoor();
          game.pressLight();
        });
        assert(!state.passed, `night ${night} seed ${seed} ${item}`);
      }
    }
  }
});

test('The bead saves the driver once, then stays cracked', () => {
  const idle = item => run({ seed: 3, night: 4, ...item }, () => {}, (state, game, log) => log.some(event => event.type === 'ward'));
  assert(!idle({}).log.some(event => event.type === 'ward'));
  const { game, log } = idle({ item: 'nazar' });
  assert.equal(log.filter(event => event.type === 'ward').length, 1);
  assert(!game.view().ward && game.view().warded > 0);
  assert.equal(game.state().ending, null);
  assert(!createGame({ seed: 3, night: 4, item: 'nazar', spent: true }).view().ward);
  let warded = 0;
  for (let seed = 0; seed < 30; seed++) {
    const { log, state } = run({ seed, night: 8, item: 'nazar' }, (game, state) => { if (!state.stall && !state.ahead) perfect(game, state); });
    const cracks = log.filter(event => event.type === 'ward').length;
    assert(cracks <= 1);
    warded += cracks;
    if (state.ending !== 'home') assert.equal(cracks, 1);
  }
  assert.equal(warded, 30);
});

test('The torch adds two flashes and the cassette warps only near something that is not a person', () => {
  for (const night of nights) {
    const plain = createGame({ seed: 1, night }).view();
    assert.equal(createGame({ seed: 1, night, item: 'fener' }).view().flashes, plain.flashes + 2);
    assert.equal(plain.tape, -1);
  }
  let warps = 0;
  run({ seed: 2, night: 8, item: 'kaset' }, (game, state) => {
    const { tape } = game.view();
    const strange = state.aboard.some(rider => rider.kind !== 'human') || state.outside.some(actor => actor.kind !== 'human') ||
      state.prying || game.view().stall || game.view().ahead?.who !== 'human' && game.view().ahead;
    if (tape > 0) {
      warps++;
      assert(strange);
    }
    perfect(game, state);
  });
  assert(warps > 20);
});

test('Everybody gets the same road on the same day and another one tomorrow', () => {
  const today = dailySeed(dayNumber(new Date(2026, 11, 24)));
  const tomorrow = dailySeed(dayNumber(new Date(2026, 11, 25)));
  assert.equal(dayNumber(new Date(2026, 0, 5)), 20260105);
  for (let round = 0; round < 6; round++) {
    assert.deepEqual(createRoute(today, DAILY, TUNING, round), createRoute(today, DAILY, TUNING, round));
    assert.notDeepEqual(createRoute(today, DAILY, TUNING, round), createRoute(tomorrow, DAILY, TUNING, round));
    assert.equal(run({ seed: today, night: DAILY, round }, perfect).state.ending, 'home');
  }
  assert.equal(hintNight(4, 0), 4);
  assert(hintNight(DAILY, 0) < hintNight(DAILY, 1));
});

test('The missing driver walks out last, but only if nobody was lost', () => {
  const night = NIGHTS.length;
  for (let seed = 0; seed < 12; seed++) {
    const { log, game, state } = run({ seed, night, reunion: true }, perfect, state => state.phase === 'dawn' && state.humansHome === state.humansPossible);
    game.step(1.8);
    assert(game.view().departures.some(rider => rider.kind === 'driver' && rider.last));
    assert.equal(game.view().departures.filter(rider => rider.last).length, 1);
    while (game.state().phase !== 'result') game.step(0.1);
    assert(game.state().passed && game.state().complete && state.humansPossible > 0 && log.length);
  }
  assert(!run({ seed: 1, night }, perfect).log.some(event => event.type === 'driver'));
  let dropped = false;
  const { log, state } = run({ seed: 1, night, reunion: true }, (game, state) => {
    if (!dropped && state.phase === 'road' && state.aboard.length) dropped = game.tapSeat(state.aboard[0].seat);
    perfect(game, game.state());
  });
  assert(!state.complete && !log.some(event => event.type === 'driver'));
});

test('Clues, items and endings are told in both languages', () => {
  assert.equal(CLUES.length, NIGHTS.length);
  assert.equal(new Set(CLUES).size, CLUES.length);
  assert.deepEqual(Object.keys(FOUND_AFTER), [...ITEMS]);
  for (const copy of [strings.tr, strings.en]) {
    assert.equal(copy.secret.length, 3);
    for (const item of ITEMS) assert.equal(copy.item[item].length, 2);
    for (const key of ['doorEnd', 'mirrorEnd', 'roadEnd', 'roadLate', 'stallEnd']) assert(copy[key]);
  }
});
