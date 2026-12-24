import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, TUNING } from '../src/sim.js';
import { DAILY, ENDLESS, NIGHTS, nightRules } from '../src/nights.js';
import { createRoute, HUNTERS, WALKERS } from '../src/stops.js';
import { stalk } from '../src/framing.js';
import { strings } from '../src/strings.js';
import { CLUES, HOME_AT, partsTold, readTrips, writeTrips } from '../src/story.js';
import { canWrite } from '../src/writing.js';
import { perfect } from './players.js';

const nights = [...NIGHTS.keys()].map(index => index + 1);
const route = (seed, night, round) => createRoute(seed, night, TUNING, round);
const stopsWith = (art, night, count = 5) => {
  const found = [];
  for (let seed = 0; seed < 400 && found.length < count; seed++) {
    const index = route(seed, night).stops.findIndex(stop =>
      stop.arrivals.some(actor => actor.art === art && actor.kind === 'hunter' && !actor.late));
    if (index >= 0) found.push({ seed, startStop: index + 1, stop: route(seed, night).stops[index] });
  }
  assert(found.length, `${art} never shows up on night ${night}`);
  return found;
};

function run(options, policy, limit = 260) {
  const game = createGame(options);
  const log = [];
  for (let time = 0; time < limit && game.state().phase !== 'result'; time += 0.05) {
    policy(game, game.state());
    log.push(...game.events);
    game.events.length = 0;
    game.step(0.05);
  }
  return { ...game.state(), log };
}

test('Every creature of every night crosses the road without a jump, frame by frame', () => {
  const met = new Set();
  for (const night of [...nights, ENDLESS]) {
    for (let seed = 0; seed < 12; seed++) {
      for (const [index, stop] of route(seed, night, 4).stops.entries()) {
        if (!stop.arrivals.some(actor => actor.kind === 'hunter')) continue;
        const game = createGame({ seed, night, round: 4, startStop: index + 1 });
        game.step(TUNING.approach + TUNING.opening);
        let last = 1;
        while (game.state().phase === 'open') {
          const hunter = game.view().outside.find(actor => actor.kind === 'hunter');
          if (hunter) {
            met.add(hunter.art);
            const { distance } = stalk(hunter.art, hunter.distance);
            assert(distance <= last + 1e-9, hunter.art + ' walks backward');
            assert(last - distance < 0.022, `night ${night} seed ${seed} ${hunter.art} jumps ${(last - distance).toFixed(3)}`);
            last = distance;
          }
          game.step(1 / 60);
        }
      }
    }
  }
  assert.deepEqual([...met].sort(), [...HUNTERS].sort());
});

test('Gulyabani and Alkarisi never overtake a rider, so the headlights always help when they must', () => {
  for (const night of [...nights, ENDLESS]) {
    for (let seed = 0; seed < 150; seed++) {
      for (const { arrivals } of route(seed, night).stops) {
        const hunter = arrivals.find(actor => actor.kind === 'hunter');
        const last = Math.max(...arrivals.filter(actor => actor.kind !== 'hunter').map(actor => actor.arrival));
        if (hunter && hunter.arrival < last) assert(!['gulyabani', 'alkarisi'].includes(hunter.art));
      }
    }
  }
});

test('The headlights do nothing to Gulyabani and cost nothing', () => {
  const { seed, startStop } = stopsWith('gulyabani', 4)[0];
  const game = createGame({ seed, startStop, night: 4 });
  game.step(TUNING.approach + TUNING.opening);
  while (!game.state().outside.some(actor => actor.kind === 'hunter' && actor.distance < 0.8)) game.step(0.01);
  assert(game.view().fearless);
  assert(!game.pressLight());
  assert.equal(game.state().flashes, nightRules(4).flashes);
});

test('Alkarisi stands still behind a walking rider and moves again once they are aboard', () => {
  const { seed, startStop, stop } = stopsWith('alkarisi', 1)[0];
  const boarded = Math.max(...stop.arrivals.filter(actor => actor.kind !== 'hunter').map(actor => actor.arrival));
  const game = createGame({ seed, startStop });
  const place = () => game.state().outside.find(actor => actor.kind === 'hunter').distance;
  game.step(TUNING.approach + TUNING.opening + boarded * 0.8);
  const still = place();
  game.step(boarded * 0.15);
  assert.equal(place(), still);
  game.step(boarded * 0.05 + 0.5);
  assert(place() < still);
});

test('Hortlak pries at the door on the road after it was shut in its face', () => {
  let held = 0;
  for (const { seed, startStop } of stopsWith('hortlak', 5, 12)) {
    if (route(seed, 5).legs[startStop]) continue;
    const near = run({ seed, startStop, night: 5 }, (game, state) => {
      const hunter = state.outside.find(actor => actor.kind === 'hunter');
      if (state.doorOpen && !state.outside.some(actor => actor.kind !== 'hunter') && hunter?.distance < 0.3) game.pressDoor();
    }, 24);
    if (near.log.some(event => event.type === 'pry' && event.art === 'hortlak')) held++;
  }
  assert(held > 0);
});

test('The dispatcher tells the truth for ten nights, then somebody else joins in', () => {
  for (const night of [...nights, ENDLESS]) {
    for (let seed = 0; seed < 60; seed++) {
      const { calls, stops, legs, rules } = route(seed, night);
      const spoken = calls.filter(call => call && call.place !== 'fork');
      const lies = spoken.filter(call => call.lie).length;
      assert.equal(lies, Math.min(rules.lies ?? 0, spoken.length));
      if (night < 11) assert.equal(lies, 0);
      else assert(spoken[0].lie && lies < spoken.length, 'both voices are heard');
      calls.forEach((call, index) => {
        if (!call) return;
        if (call.place === 'fork') {
          assert.equal(legs[index].kind, 'fork');
          assert.equal(call.message, call.lie ? 'bridgeLie' : legs[index].closed ? 'bridgeClosed' : 'bridgeOpen');
          return;
        }
        assert.equal(call.place, stops[index].kind);
        assert.notEqual(legs[index]?.kind, 'lamp');
        if (!call.lie && call.message !== 'unsure') assert.equal(call.message, stops[index].type);
      });
    }
  }
});

test('Only the real dispatcher signs off, in both languages', () => {
  for (const [locale, word] of [['tr', 'tamam.'], ['en', 'over.']]) {
    const { calls } = strings[locale];
    for (const [message, text] of Object.entries(calls)) {
      assert.equal(text.endsWith(word), !['empty', 'all', 'wait', 'bridgeLie'].includes(message), `${locale} ${message}`);
    }
    assert.deepEqual(Object.keys(calls), Object.keys(strings.tr.calls));
  }
});

test('People speak their own lines and impostors only repeat what was already said', () => {
  let echoes = 0;
  for (const night of nights) {
    for (let seed = 0; seed < 40; seed++) {
      const heard = new Set();
      for (const event of run({ seed, night }, perfect).log) {
        if (event.type !== 'speak' || event.line === 'lure') continue;
        const key = event.voice + event.line;
        assert.equal(heard.has(key), event.echo, `night ${night} seed ${seed}`);
        if (event.echo) echoes++;
        heard.add(key);
      }
    }
  }
  assert(echoes > 100);
});

test('Karakoncolos calls from outside while the door is open', () => {
  const calls = stopsWith('karakoncolos', 3).map(({ seed, startStop }) =>
    run({ seed, startStop, night: 3 }, () => {}, 14).log.filter(event => event.line === 'lure').length);
  assert(calls.every(count => count === 1));
});

test('The endless night keeps getting harder, stays fair, and cannot be mashed', () => {
  for (let round = 0; round < 12; round++) {
    const [now, next] = [nightRules(ENDLESS, round), nightRules(ENDLESS, round + 1)];
    for (const key of ['margin', 'blinkEvery', 'pryLength', 'lampLimit']) assert(next[key] <= now[key]);
    for (let seed = 0; seed < 25; seed++) {
      const people = route(seed, ENDLESS, round).stops.flatMap(stop =>
        stop.arrivals.filter(actor => actor.kind === 'human').map(actor => actor.art));
      assert.equal(new Set(people).size, people.length);
      const state = run({ seed, night: ENDLESS, round }, perfect);
      assert(state.passed, `round ${round} seed ${seed} ${state.ending}`);
      assert.equal(state.cleared + state.crossed, now.stops.length + now.fork);
      assert(!run({ seed, night: ENDLESS, round }, game => { game.pressDoor(); game.pressLight(); }).passed);
    }
  }
});

test('Every creature, clue, voice and place has its words in both languages', () => {
  for (const copy of [strings.tr, strings.en]) {
    assert.deepEqual(Object.keys(copy).sort(), Object.keys(strings.tr).sort());
    for (const name of [...HUNTERS, 'absent', 'reversed', 'copy', '17']) assert.equal(copy.beings[name].length, 3);
    for (const art of WALKERS) {
      assert.equal(copy.lines[art].length, 3);
      assert.equal(copy.rider[art].length, 1 + HOME_AT.length);
    }
    assert.equal(copy.story.length, NIGHTS.length);
    assert.equal(copy.nightRules.length, DAILY);
  }
});

test('Every message on the window can be written with a finger, and every rider has a name for it', () => {
  for (const copy of [strings.tr, strings.en]) {
    for (const art of WALKERS) {
      for (const write of Object.values(copy.writing)) {
        const rows = write(copy.named[art]);
        assert.equal(rows.length <= 2, true);
        for (const row of rows) assert(row && canWrite(row), row);
      }
    }
  }
});

test('Riders tell their story in four parts and the count survives being stored', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 60].map(partsTold), [0, 1, 2, 2, 3, 3, 4, 4]);
  const trips = { kadin: 3, bekci: 1 };
  assert.deepEqual(readTrips(writeTrips(trips)), trips);
  for (const text of [null, '', 'kadin', 'kadin:x,:3,isci:-1']) assert.deepEqual(readTrips(text), {});
  assert.equal(CLUES.length, NIGHTS.length);
});
