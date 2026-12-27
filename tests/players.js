// Scripted drivers shared by the tests.
export function safeDoor(game, state) {
  if (state.ahead) {
    if (state.ahead.who === 'human') game.pressDoor();
    else game.pressLight();
    return;
  }
  if (state.stall) {
    const { needle, from, to, jam, done } = state.stall;
    if (!jam && !done && needle > from + 0.03 && needle < to - 0.03) game.pressDoor();
    return;
  }
  if (state.fork) {
    // Closed or not, the good road is the bridge only when it is still there.
    if ((state.fork.left === 'bridge') === state.fork.closed) game.pressLight();
    else game.pressDoor();
    return;
  }
  if (state.ask) {
    game.pay(state.ask.right);
    return;
  }
  if (state.fare && !state.fare.old) game.pay(state.fare.options.indexOf(state.fare.change));
  const waiting = state.alighting || state.outside.some(actor => actor.kind !== 'hunter');
  if (state.canLight && (state.lampOut || waiting && state.outside.some(actor =>
    actor.kind === 'hunter' && actor.distance < 0.35))) game.pressLight();
  if (state.prying || state.doorOpen && !waiting && !game.view().calm) game.pressDoor();
}

export function perfect(game, state) {
  const imposter = state.aboard.find(rider => rider.kind !== 'human');
  if (imposter && state.phase === 'road' && !state.tail) game.tapSeat(imposter.seat);
  safeDoor(game, state);
}
