import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, TUNING } from '../src/sim.js';
import { DAILY, dailySeed, dayNumber, isWinter, NIGHTS } from '../src/nights.js';
import { createRoute, RIDDLES } from '../src/stops.js';
import { strings } from '../src/strings.js';
import { perfect } from './players.js';

const day = date => dailySeed(dayNumber(date));
const evenings = Array.from({ length: 13 }, (_, index) => day(new Date(2026, 11, 25 + index)));

function play(options, policy, until = () => false) {
  const game = createGame({ night: DAILY, winter: true, ...options });
  const log = [];
  for (let time = 0; time < 300 && game.state().phase !== 'result' && !until(game.state()); time += 0.05) {
    policy(game, game.state());
    log.push(...game.events.splice(0));
    game.step(0.05);
  }
  log.push(...game.events.splice(0));
  return { game, log, state: game.state() };
}
const asked = options => play(options, perfect, state => state.ask);

test('Karakoncolos is out from Christmas to Epiphany and no longer', () => {
  for (const [month, date, out] of [[11, 24, false], [11, 25, true], [11, 31, true], [0, 1, true], [0, 6, true], [0, 7, false], [6, 1, false]]) {
    assert.equal(isWinter(dayNumber(new Date(2026, month, date))), out);
  }
});

test('The right word is in every right answer and in no wrong one', () => {
  for (const [locale, word] of [['tr', 'kara'], ['en', 'black']]) {
    const { riddles } = strings[locale];
    assert.equal(riddles.length, RIDDLES.questions);
    for (const { question, right, wrong } of riddles) {
      assert(question);
      assert.equal(new Set([...right, ...wrong]).size, RIDDLES.answers * 2);
      assert(right.length === RIDDLES.answers && wrong.length === RIDDLES.answers);
      for (const text of right) assert(text.toLocaleLowerCase(locale).includes(word), text);
      for (const text of wrong) assert(!text.toLocaleLowerCase(locale).includes(word), text);
    }
  }
});

test('Every midwinter run asks, can be won, and leaves the other nights alone', () => {
  for (const seed of evenings) {
    for (let round = 0; round < 9; round++) {
      const { log, state } = play({ seed, round }, perfect);
      assert(state.passed, `round ${round} ${state.ending}`);
      const count = log.filter(event => event.type === 'ask').length;
      assert(count >= 1 && count <= 2, `round ${round} asks ${count}`);
      assert.equal(log.filter(event => event.type === 'answer' && event.right).length, count);
    }
    assert(!createRoute(seed, DAILY, TUNING, 0).legs.some(leg => leg?.kind === 'ask'));
    for (let night = 1; night <= NIGHTS.length; night++) assert(!createRoute(seed, night, TUNING, 0, false, true).legs.some(leg => leg?.kind === 'ask'));
  }
});

test('A wrong answer or none at all ends the run', () => {
  for (const seed of evenings) {
    const wrong = asked({ seed }).game;
    wrong.pay((wrong.state().ask.right + 1) % 3);
    wrong.step(TUNING.askLunge + 0.05);
    assert.equal(wrong.state().ending, 'ask');
    const late = asked({ seed }).game;
    late.step(8);
    assert.equal(late.state().ending, 'askLate');
  }
});

test('Nothing but an answer counts while it blocks the road', () => {
  const { game, state } = asked({ seed: evenings[0] });
  assert(!game.pressDoor() && !game.pressLight());
  for (let seat = 0; seat < 9; seat++) assert(!game.tapSeat(seat));
  assert(!game.pay(3) && !game.view().canClose && !game.view().moving);
  game.step(1);
  assert.equal(game.state().count, state.count);
  assert(game.pay(game.state().ask.right) && !game.pay(0));
  game.step(TUNING.aheadAfter + 0.05);
  assert(game.view().ask === null && game.view().moving && game.state().ending === null);
});

test('It comes closer without a jump', () => {
  for (const pick of ['right', 'wrong', 'late']) {
    const { game } = asked({ seed: evenings[2] });
    let last = game.view().ask.figure.distance;
    for (let frame = 0; frame < 700 && game.view().ask && game.state().phase === 'road'; frame++) {
      if (frame === 60 && pick !== 'late') game.pay((game.state().ask.right + (pick === 'right' ? 0 : 1)) % 3);
      const { distance } = game.view().ask.figure;
      assert(distance <= last + 1e-9 && last - distance < 0.75, `${pick} ${last - distance}`);
      last = distance;
      game.step(1 / 60);
    }
  }
});

test('Mashing the first answer does not get through an evening', () => {
  let through = 0;
  for (const seed of evenings) {
    let round = 0;
    while (round < 3 && play({ seed, round }, (game, state) => state.ask ? game.pay(0) : perfect(game, state)).state.passed) round++;
    if (round === 3) through++;
  }
  assert(through <= 2, `${through} evenings`);
});
