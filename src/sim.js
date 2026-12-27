import { createRoute, seededRandom } from './stops.js';
import { isEndless } from './nights.js';

// Durations in seconds. step() also takes seconds.
export const TUNING = Object.freeze({
  fixedStep: 0.01, roadEmpty: 4, roadFull: 6.5, roadFinal: 7.05,
  approach: 1, opening: 0.7, closing: 0.55, walkMin: 3, walkMax: 3.6,
  entrySlide: 0.28, slowWalk: 4.6, overtake: 0.9, dawdle: 5.5, runTime: 2, radioStart: 0.8,
  flashLength: 2.2, pryStart: 2.2, slamLength: 0.45, pryGap: 0.5, lampStart: 0.9,
  runFirst: 2.8, runSecond: 3.12, runLast: 3.45, bridgeWait: 2.4, bridgeWalk: 4.6, hunterReach: 0.45, humanReach: 0.3,
  garageGrace: 7, blinkLength: 0.25, ejectLength: 0.48,
  ejectDark: 0.24, handDelay: 0.08, handLength: 2.65, captionLength: 3.6,
  mirrorGrace: 0.75, strikeDark: 0.1, strikeLength: 0.8, unloadEvery: 0.7, dawnPause: 1.15, dawnWalk: 2.7, dawnGlance: 1.25, dawnGlanceEnd: 1.93,
  windowRide: 1, windowFade: 0.48,
  quietLead: 1.45, omenStart: 1.1, omenLength: 2.35,
  bellStart: 1.5, alightAt: Object.freeze({ inen: 2.4, telas: 4.2, aktarma: 1.8 }), alightWalk: 2.7,
  aheadStart: 2.1, aheadGuard: 0.4, aheadAfter: 1.15, aheadTurn: 0.32,
  stallStart: 2, stallJam: 0.55, stallFlood: 0.9, stallGrip: 0.24, stallAfter: 0.5, knockEvery: 1.35,
  wardLength: 1.1, torchFlashes: 2,
  fareStart: 1.1, fareGuard: 0.35, noteStart: 0.9,
  forkStart: 2.1, forkGuard: 0.4, forkAfter: 1.35, forkFall: 1.7,
  askStart: 2.1, askGuard: 0.5, askLunge: 0.42,
  tailStart: 0.3, tailRise: 1.2, tailFall: 0.9, tailFar: 0.7,
  footstepEvery: 0.46, windowHit: 0.35, windowRelease: 2.1, ejectionVisible: 2, cameraShake: 0.28
});

const backToFront = [6, 7, 8, 3, 4, 5, 0, 1, 2];
const roundTick = time => Math.round(time / TUNING.fixedStep);
const ceilTick = time => Math.ceil(time / TUNING.fixedStep - 1e-8);
const clamp = value => Math.max(0, Math.min(1, value));

function along(path, time) {
  for (let index = 1; index < path.length; index++) {
    const [end, to] = path[index];
    if (time >= end) continue;
    const [start, from] = path[index - 1];
    return from + (to - from) * clamp((time - start) / (end - start));
  }
  return path.at(-1)[1];
}

export const ITEMS = Object.freeze(['fener', 'kaset', 'nazar']);

export function createGame({ seed = 1, startStop = 1, night = 1, round = 0, item = null, spent = false, before = 0, reunion = false, silent = false, winter = false } = {}) {
  const { rules, legs, calls, stops: route } = createRoute(seed, night, TUNING, round, silent, winter);
  const first = Math.max(0, Math.min(route.length - 1, Math.trunc(startStop) - 1 || 0));
  const board = Array(9).fill(null);
  const events = [];
  const movedFrom = Array(9).fill(null);
  const omens = Array(legs.length).fill(null);
  const kinds = ['figure', 'glance', 'breath', 'palm'];
  const random = seededRandom(seed ^ 0x5c9c64a1);
  const quietLegs = legs.flatMap((event, leg) => event ? [] : [leg]);
  for (let index = 0; index < 3 && quietLegs.length; index++) {
    const leg = quietLegs.splice(Math.floor(random() * quietLegs.length), 1)[0];
    omens[leg] = kinds.splice(Math.floor(random() * kinds.length), 1)[0];
  }
  const tongue = seededRandom(seed ^ 0x3b1d07e5);
  const purse = seededRandom(seed ^ 0x71f3a94d);
  const said = [];
  const delivered = [];
  const losses = [];
  let humansPossible = route.slice(first).reduce((sum, stop) =>
    sum + stop.arrivals.filter(actor => actor.kind === 'human').length, 0) +
    legs.slice(first + 1).filter(leg => leg?.who === 'human').length;
  let stopIndex = first;
  let phase = first === 0 ? 'road' : 'approach';
  let tick = 0;
  let elapsed = 0;
  let remainder = 0;
  let platform = [];
  let ejections = [];
  const departures = [];
  let count = 0;
  let humansHome = 0;
  let ending = null;
  let face = null;
  let initialRoad = first === 0;
  let holdUntil = 0;
  let doorQueued = false;
  let forsaken = null;
  let clinging = null;
  let cleared = 0;
  const maxFlashes = rules.flashes + (item === 'fener' ? TUNING.torchFlashes : 0);
  let flashes = maxFlashes;
  let ward = item === 'nazar' && !spent;
  let wardAt = -Infinity;
  // Interludes on the road run on their own clock, so nothing else happens meanwhile.
  let bell = null;
  let ahead = null;
  let stall = null;
  let fork = null;
  let ask = null;
  // Money, writing and headlights in the mirror share the clock of the road, and so do the seats.
  let fare = null;
  let note = null;
  let honest = false;
  let crossed = 0;
  let onBridge = false;
  let litFrom = -Infinity;
  let prying = null;
  let slammed = null;
  let lampOut = null;
  let darkUntil = 0;
  let handAt = -Infinity;
  let handShown = false;
  let shakeAt = -Infinity;
  let nextStep = 0;
  let nextUnload = 0;
  let roadDuration = TUNING.roadEmpty;
  const roadLeg = () => initialRoad ? 0 : stopIndex + 1;
  // Hortlak holds on to a door that was shut in its face and pries at it down the road.
  const legEvent = () => legs[roadLeg()] ?? (clinging && !initialRoad ? { kind: 'pry', art: clinging } : null);

  function emit(type, extras = {}) {
    events.push({ type, ...extras });
  }

  function switchTo(next) {
    phase = next;
    if (next === 'result') platform = [];
    elapsed = 0;
    emit(next, { stopIndex, stopKind: route[stopIndex]?.kind ?? 'son', stopType: route[stopIndex]?.type });
  }

  function recordLoss(index) {
    losses[index] = (losses[index] ?? 0) + 1;
  }

  // The glass bead cracks once instead of its owner.
  function guarded() {
    if (!ward) return false;
    ward = false;
    wardAt = tick;
    shakeAt = tick;
    emit('ward');
    return true;
  }

  function fail(kind, art, culprit) {
    ending = kind;
    face = art;
    ahead = stall = fork = ask = fare = note = null;
    switchTo('strike');
    emit('caught', { kind, culprit });
  }

  function beginOpening() {
    litFrom = -Infinity;
    platform = route[stopIndex].arrivals.map((actor, index) => ({
      ...actor, index, held: 0,
      arrivalTick: ceilTick(actor.arrival), delayTick: ceilTick(actor.delay), status: 'waiting',
      lureTick: actor.lure ? ceilTick(actor.lure) : -1
    }));
    nextStep = 0;
    doorQueued = false;
    forsaken = clinging = null;
    switchTo('opening');
  }

  function beginRoad() {
    // A seat denied to a person does not stay empty.
    if (forsaken) boardActor({ kind: 'absent', art: forsaken });
    forsaken = null;
    prying = slammed = lampOut = bell = fare = note = null;
    onBridge = false;
    cleared++;
    clinging = rules.pry && platform.some(actor => actor.art === 'hortlak' && actor.kind === 'hunter' && actor.near) ? 'hortlak' : null;
    roadDuration = stopIndex === route.length - 1 ? TUNING.roadFinal :
      count || legEvent() ? TUNING.roadFull : TUNING.roadEmpty;
    switchTo('road');
  }

  function pressDoor() {
    if (stall) return turnKey();
    if (ahead) return stopFor();
    if (fork) return choose(fork.left);
    if (phase === 'road' && prying) {
      slammed = { from: elapsed, gap: pryGap(), art: prying.art };
      prying = null;
      emit('slam');
      return true;
    }
    if (phase !== 'open') return false;
    // A press during the brake is kept and takes effect as soon as it ends.
    if (tick < holdUntil) {
      doorQueued = true;
      return true;
    }
    doorQueued = false;
    let left = 0;
    for (const actor of platform) {
      if (actor.status === 'waiting') {
        actor.closedDistance = distance(actor);
        actor.near = actor.closedDistance <= (actor.kind === 'hunter' ? TUNING.hunterReach : TUNING.humanReach);
        if (actor.kind === 'human') {
          recordLoss(stopIndex);
          forsaken ??= actor.art;
          left++;
        }
      }
    }
    if (alighting()) {
      // Whoever is kept from getting off is not the same afterwards.
      const seat = board.indexOf(bell.rider);
      board[seat] = { ...bell.rider, kind: 'absent' };
      recordLoss(stopIndex);
      emit('missed');
    }
    switchTo('closing');
    if (left) emit('left', { left });
    return true;
  }

  function pryGap() {
    return prying ? clamp((elapsed - prying.from) / roundTick(rules.pryLength)) : 0;
  }

  // A creature's own clock stops while the headlights are on it.
  const clock = actor => elapsed - actor.held;
  const lit = () => phase === 'open' && elapsed - litFrom < roundTick(TUNING.flashLength);
  const fearless = actor => actor.art === 'gulyabani';
  const lurking = () => phase === 'open' && platform.find(actor =>
    actor.kind === 'hunter' && actor.status === 'waiting' && elapsed >= actor.delayTick);

  // A rider who rang and is still inside.
  const alighting = () => Boolean(bell?.rider && board.includes(bell.rider));

  const aheadOpen = () => Boolean(ahead && !ahead.outcome && ahead.time >= roundTick(TUNING.aheadGuard));

  function settle(outcome) {
    ahead.outcome = outcome;
    ahead.settled = ahead.time;
  }

  function stopFor() {
    if (!aheadOpen()) return false;
    settle('stop');
    shakeAt = tick;
    emit('stopFor', { who: ahead.who });
    return true;
  }

  function honk() {
    if (!aheadOpen()) return false;
    settle('horn');
    emit('horn', { who: ahead.who });
    if (ahead.who === 'human') {
      recordLoss(stopIndex);
      emit('passedBy');
    }
    return true;
  }

  function aheadTick() {
    ahead.time++;
    if (!ahead.outcome) {
      if (ahead.time < roundTick(rules.aheadLength)) return;
      if (ahead.who === 'hunter') {
        if (!guarded()) return fail('late', 'yuz-' + ahead.art, ahead.art);
        settle('horn');
      } else {
        settle('late');
        shakeAt = tick;
        if (ahead.who === 'human') {
          recordLoss(stopIndex);
          emit('passedBy');
        }
      }
      return;
    }
    const after = ahead.time - ahead.settled;
    // Stopping for something that is not a person ends right there.
    if (ahead.outcome === 'stop' && ahead.who === 'hunter' && after >= roundTick(0.3)) {
      if (!guarded()) return fail('road', 'yuz-' + ahead.art, ahead.art);
      ahead.outcome = 'horn';
    }
    if (after < roundTick(TUNING.aheadAfter)) return;
    const { who, art, outcome } = ahead;
    ahead = null;
    if (who === 'human' && outcome === 'stop') {
      const rider = boardActor({ kind: 'human', art });
      if (rider) speak(rider);
    }
    if (who === 'reversed' && outcome !== 'horn') {
      boardActor({ kind: 'reversed', art });
      emit('slipped');
    }
  }

  // The key only catches while the needle is in the green; pumping it floods the engine.
  const zoneStart = () => 0.52 + random() * 0.2;
  function turnKey() {
    if (stall.done || stall.jam > 0) return false;
    const needle = stall.sweep / roundTick(rules.sweep);
    if (needle >= stall.zone && needle <= stall.zone + TUNING.stallGrip) {
      stall.done = 1;
      emit('started');
    } else {
      stall.jam = roundTick(TUNING.stallJam);
      stall.sweep = 0;
      stall.time += roundTick(TUNING.stallFlood);
      stall.zone = zoneStart();
      emit('crank');
    }
    return true;
  }

  function stallTick() {
    if (stall.done) {
      if (++stall.done > roundTick(TUNING.stallAfter)) stall = null;
      return;
    }
    stall.time++;
    if (stall.jam > 0) stall.jam--;
    else if (++stall.sweep > roundTick(rules.sweep)) stall.sweep = 0;
    if (stall.time >= stall.knock) {
      stall.knock += roundTick(TUNING.knockEvery);
      emit('knock', { near: clamp(stall.time / roundTick(rules.stallLimit)) });
    }
    if (stall.time >= roundTick(rules.stallLimit)) {
      if (guarded()) stall.done = 1;
      else fail('stall', 'yuz-' + stall.art, stall.art);
    }
  }

  const forkOpen = () => Boolean(fork && !fork.choice && fork.time >= roundTick(TUNING.forkGuard));

  function choose(road) {
    if (!forkOpen()) return false;
    fork.choice = road;
    fork.settled = fork.time;
    emit('turn', { road });
    return true;
  }

  function forkTick() {
    fork.time++;
    if (!fork.choice) {
      // Seventeen has always taken the bridge.
      if (fork.time >= roundTick(rules.forkLength)) choose('bridge');
      return;
    }
    const after = fork.time - fork.settled;
    if (fork.choice === 'bridge' && fork.closed) {
      if (after === roundTick(TUNING.forkFall * 0.35)) emit('edge');
      if (after < roundTick(TUNING.forkFall)) return;
      if (!guarded()) return fail('bridge', 'yuz-dere');
      // The bead leaves just enough room to turn around.
      fork.choice = 'long';
      fork.settled = fork.time;
      return;
    }
    if (after < roundTick(TUNING.forkAfter)) return;
    const { choice, extra } = fork;
    fork = null;
    if (choice === 'bridge') {
      crossed++;
      onBridge = true;
      emit('crossed');
      return;
    }
    const next = route[stopIndex + 1];
    route.splice(stopIndex + 1, 0, extra);
    legs.splice(stopIndex + 2, 0, null);
    omens.splice(stopIndex + 2, 0, null);
    calls.splice(stopIndex + 2, 0, next && !silent ? { place: next.kind, message: next.type === 'sahte' ? 'unsure' : next.type, lie: false } : null);
    humansPossible += extra.arrivals.filter(actor => actor.kind === 'human').length;
    roadDuration = TUNING.roadFull;
  }

  const askOpen = () => Boolean(ask && !ask.outcome && ask.time >= roundTick(TUNING.askGuard));

  function answer(index) {
    if (!askOpen() || !(index in ask.options)) return false;
    const { right } = ask.options[index];
    ask.outcome = right ? 'right' : 'wrong';
    ask.settled = ask.time;
    emit('answer', { right });
    return true;
  }

  // It blocks the road until it hears the word, and comes a little closer all the while.
  function askTick() {
    ask.time++;
    if (!ask.outcome) {
      if (ask.time < roundTick(rules.askLength)) return;
      ask.outcome = 'late';
      ask.settled = ask.time;
      return;
    }
    const after = ask.time - ask.settled;
    if (ask.outcome !== 'right') {
      if (after < roundTick(TUNING.askLunge)) return;
      if (!guarded()) return fail(ask.outcome === 'late' ? 'askLate' : 'ask', 'yuz-' + ask.art, ask.art);
      ask.outcome = 'right';
      ask.settled = ask.time;
      return;
    }
    if (after >= roundTick(TUNING.aheadAfter)) ask = null;
  }

  const strangers = () => board.filter(rider => rider && rider.kind !== 'human');
  const people = () => board.filter(rider => rider?.kind === 'human');
  const oneOf = items => items[Math.floor(purse() * items.length)];

  // Somebody passes the fare up. Money that went out of use long ago comes from somebody else who did.
  function openFare() {
    const [others, humans] = [strangers(), people()];
    if (!others.length && !humans.length) return;
    const giver = others.length && (!humans.length || purse() < 0.8) ? oneOf(others) : oneOf(humans);
    const given = purse() < 0.5 ? 10 : 20;
    const price = 6 + Math.floor(purse() * 3);
    const change = given - price;
    const options = [change];
    for (const wrong of [change + 1, change - 1, change + 2, price].sort(() => purse() - 0.5)) {
      if (options.length < 3 && !options.includes(wrong)) options.push(wrong);
    }
    options.sort((a, b) => a - b);
    fare = { giver, old: giver.kind !== 'human', given, price, change, options, from: elapsed };
    emit('fare', { old: fare.old, seat: board.indexOf(giver) });
  }

  function shortchange() {
    const seat = board.indexOf(fare.giver);
    fare = null;
    release(seat);
    emit('walkout');
  }

  function pay(index) {
    if (ask) return answer(index);
    if (!fare || tick < holdUntil || elapsed - fare.from < roundTick(TUNING.fareGuard) || !(index in fare.options)) return false;
    if (fare.old) {
      // Taking it lets them all come closer.
      fare = null;
      emit('fooled');
      blink();
    } else if (fare.options[index] === fare.change) {
      fare = null;
      emit('paid');
    } else shortchange();
    return true;
  }

  function fareTick() {
    if (!board.includes(fare.giver)) fare = null;
    else if (elapsed - fare.from >= roundTick(rules.fareLength)) {
      if (!fare.old) return shortchange();
      fare = null;
      emit('withdrawn');
    }
  }

  // A scared rider writes on the glass. Whatever writes from the outside comes out backwards.
  function writeNote() {
    const [others, humans] = [strangers(), people()];
    const free = humans.filter(rider => !others.some(other => other.art === rider.art));
    const honestly = humans.length > 0 && (!honest && others.length > 0 || purse() < (others.length ? 0.6 : 0.35));
    if (honestly) {
      const other = others.length ? oneOf(others) : null;
      honest ||= Boolean(other);
      note = !other ? { key: 'all' } : other.kind === 'absent' ? { key: 'empty' } :
        { key: other.kind === 'copy' ? 'twice' : 'breath', who: other.art };
    } else note = free.length && (!others.length || purse() < 0.6) ? { key: 'breath', who: oneOf(free).art } : { key: others.length ? 'all' : 'door' };
    note.lie = !honestly;
    note.from = elapsed;
    emit('note', { lie: note.lie });
  }

  const tailTimes = () => [TUNING.tailStart, TUNING.tailRise, rules.tailLength, TUNING.tailFall].map(roundTick);

  // The other minibus: far lights, then right behind, then gone. It never skips any of the way.
  function tailView() {
    if (phase !== 'road' || legEvent()?.kind !== 'tail') return null;
    const [start, rise, stay, fall] = tailTimes();
    const time = elapsed - start;
    if (time < 0 || time >= rise + stay + fall) return null;
    const { tailFar } = TUNING;
    const gap = time < rise ? tailFar * (time / rise) ** 2 :
      time < rise + stay ? tailFar + (1 - tailFar) * Math.sin((time - rise) / stay * Math.PI / 2) :
        (1 - (time - rise - stay) / fall) ** 1.6;
    return { gap, near: time >= rise && time < rise + stay, leaving: time >= rise + stay };
  }

  function canLight() {
    if (ahead) return aheadOpen();
    if (fork) return forkOpen();
    if (stall || ask) return false;
    if (phase === 'road') return Boolean(lampOut);
    const hunter = lurking();
    return Boolean(hunter && !fearless(hunter) && flashes > 0 && !lit());
  }

  function pressLight() {
    if (!canLight()) return false;
    if (ahead) return honk();
    if (fork) return choose(fork.left === 'bridge' ? 'long' : 'bridge');
    if (phase === 'road') {
      lampOut = null;
      emit('lampOn');
    } else {
      flashes--;
      litFrom = elapsed;
      emit('flash');
    }
    return true;
  }

  function tapSeat(index) {
    if (!['road', 'approach', 'opening', 'open', 'closing'].includes(phase) || tick < holdUntil || ahead || fork || ask) return false;
    const recent = movedFrom[index];
    const movedSeat = recent && tick - recent.tick <= roundTick(TUNING.mirrorGrace)
      ? board.indexOf(recent.rider) : -1;
    const seat = movedSeat >= 0 ? movedSeat : index;
    const rider = board[seat];
    if (!rider) return false;
    // Braking with the other minibus right behind lets it catch up.
    if (tailView()?.near && !guarded()) {
      fail('tail', 'yuz-17');
      return true;
    }
    if (movedSeat >= 0) movedFrom[index] = null;
    if (fare?.old && fare.giver === rider) emit('refused');
    release(seat);
    emit('eject', { kind: rider.kind });
    return true;
  }

  function release(seat) {
    const rider = board[seat];
    board[seat] = null;
    count--;
    holdUntil = tick + roundTick(TUNING.ejectLength);
    darkUntil = Math.max(darkUntil, tick + roundTick(TUNING.ejectDark));
    shakeAt = tick;
    ejections = [{ ...rider, tick }];
    if (rider.kind === 'human') recordLoss(rider.origin);
  }

  // Everyone has something to say. An impostor only repeats what it has heard from the others.
  function speak(rider) {
    if (rider.kind === 'human') {
      said.push({ voice: rider.art, line: Math.floor(tongue() * 2) });
      emit('speak', { ...said.at(-1), echo: false, seat: board.indexOf(rider) });
      return;
    }
    const heard = rider.kind === 'copy' ? said.find(({ voice }) => voice === rider.art) : null;
    const line = heard ?? said[Math.floor(tongue() * said.length)];
    if (line) emit('speak', { ...line, echo: true, seat: board.indexOf(rider) });
  }

  function boardActor(actor) {
    let { kind, art } = actor;
    if (kind === 'copy') {
      // Without somebody to imitate, a copy has no face to show.
      const twin = board.find(rider => rider?.kind === 'human' && rider.art === art) ??
        board.find(rider => rider?.kind === 'human');
      if (twin) art = twin.art;
      else kind = 'absent';
    }
    // Normal riders fill the front first, leaving room for a new arrival in the rear.
    const seat = kind === 'human' ? board.indexOf(null) : backToFront.find(index => !board[index]) ?? -1;
    actor.status = seat < 0 ? 'refused' : 'boarded';
    if (seat < 0) {
      if (kind === 'human') {
        recordLoss(stopIndex);
        emit('left', { left: 1 });
      }
      return;
    }
    board[seat] = { kind, art, origin: stopIndex };
    count++;
    emit('board', { seat, kind });
    return board[seat];
  }

  function blink() {
    darkUntil = tick + roundTick(TUNING.blinkLength);
    emit('blink');
    for (let index = 0; index < board.length; index++) {
      const rider = board[index];
      if (!rider || rider.kind === 'human') continue;
      if (index < 3) {
        if (guarded()) {
          board[index] = null;
          count--;
          ejections = [{ ...rider, tick }];
          continue;
        }
        fail('mirror', 'yuz-yok', rider.kind);
        return;
      }
      const front = index - 3;
      const across = Math.floor(front / 3) * 3;
      const openSeat = board[front] ? board.findIndex((item, seat) =>
        seat >= across && seat < across + 3 && !item) : front;
      const destination = openSeat < 0 ? front : openSeat;
      board[index] = board[destination];
      board[destination] = rider;
      movedFrom[index] = { rider, tick };
      if (rider.kind === 'absent' && !handShown && !legEvent()) {
        handShown = true;
        handAt = darkUntil + roundTick(TUNING.handDelay);
      }
    }
  }

  function letOff() {
    const { rider } = bell;
    board[board.indexOf(rider)] = null;
    count--;
    humansHome++;
    departures.push({ ...rider, tick, last: false });
    delivered.push(rider.art);
    bell.rider = null;
    emit('alight', { early: true });
  }

  function walkTick() {
    if (alighting() && elapsed >= bell.alightTick) letOff();
    for (const actor of platform) {
      if (actor.kind === 'hunter') {
        if (elapsed === Math.max(1, actor.delayTick)) emit('meet', { art: actor.art });
        if (elapsed === actor.lureTick) emit('speak', { voice: said.at(-1)?.voice ?? 'yasli', line: 'lure', echo: false });
        if (lit() && !fearless(actor) && elapsed >= actor.delayTick) actor.held++;
      }
      if (night > 1 && actor.kind === 'hunter' && elapsed === actor.delayTick &&
          (alighting() && bell.alightTick > actor.arrivalTick ||
            platform.some(other => other.kind !== 'hunter' && other.status === 'waiting' && other.arrivalTick > actor.arrivalTick))) {
        emit('overtake');
      }
      if (actor.status !== 'waiting' || clock(actor) < actor.arrivalTick) continue;
      if (actor.kind === 'hunter') {
        if (guarded()) {
          actor.status = 'warded';
          continue;
        }
        fail('door', 'yuz-' + actor.art, actor.art);
        return;
      }
      if (phase === 'open') {
        const rider = boardActor(actor);
        if (rider) speak(rider);
      }
    }
    if (elapsed >= nextStep && platform.some(actor =>
      actor.status === 'waiting' && elapsed >= actor.delayTick)) {
      nextStep = elapsed + roundTick(TUNING.footstepEvery);
      emit('footstep');
    }
  }

  function ringBell() {
    const stop = initialRoad ? null : route[stopIndex + 1];
    if (!stop?.bell || elapsed !== roundTick(TUNING.bellStart)) return;
    // Whoever has been aboard the longest gets off; without anybody to stand up it is not a person ringing.
    const rider = stop.bell.alightAt ? board.filter(rider => rider?.kind === 'human').sort((a, b) => a.origin - b.origin)[0] ?? null : null;
    bell = { rider, real: Boolean(rider), alightTick: ceilTick(stop.bell.alightAt), rung: tick };
    emit('bell', { real: bell.real });
  }

  function roadEvent() {
    ringBell();
    const event = legEvent();
    if (event?.kind === 'ahead' && elapsed === roundTick(TUNING.aheadStart)) {
      ahead = { who: event.who, art: event.art, time: 0, outcome: null, settled: 0 };
      emit('ahead', { who: event.who, art: event.art });
    }
    if (event?.kind === 'stall' && elapsed === roundTick(TUNING.stallStart)) {
      stall = { art: event.art, time: 0, sweep: 0, jam: 0, zone: zoneStart(), knock: roundTick(1.2), done: 0 };
      emit('stall', { art: event.art });
    }
    if (event?.kind === 'fork' && elapsed === roundTick(TUNING.forkStart)) {
      const { left, closed, extra } = event;
      fork = { left, closed, extra, time: 0, choice: null, settled: 0 };
      emit('fork');
    }
    if (event?.kind === 'ask' && elapsed === roundTick(TUNING.askStart)) {
      const { art, question, options } = event;
      ask = { art, question, options, time: 0, outcome: null, settled: 0 };
      emit('ask', { art, question });
    }
    if (event?.kind === 'fare' && elapsed === roundTick(TUNING.fareStart)) openFare();
    if (event?.kind === 'note' && elapsed === roundTick(TUNING.noteStart) && count) writeNote();
    if (event?.kind === 'tail') {
      const [start, rise, stay] = tailTimes();
      if (elapsed === start) emit('tail');
      if (elapsed === start + rise) emit('tailNear');
      if (elapsed === start + rise + stay) emit('tailGone');
    }
    if (fare) fareTick();
    if (event?.kind === 'pry') {
      if (elapsed === roundTick(TUNING.pryStart)) {
        prying = { from: elapsed, art: event.art };
        emit('pry', { art: event.art });
      }
      if (prying && elapsed - prying.from >= roundTick(rules.pryLength)) {
        if (guarded()) {
          slammed = { from: elapsed, gap: 1, art: prying.art };
          prying = null;
        } else fail('door', 'yuz-' + event.art, event.art);
      }
    }
    if (event?.kind === 'lamp') {
      if (elapsed === roundTick(TUNING.lampStart)) {
        lampOut = { from: elapsed, visited: false };
        emit('lampOut');
      }
      // Leave the cabin dark for too long and somebody gets in.
      if (lampOut && !lampOut.visited && elapsed - lampOut.from >= roundTick(rules.lampLimit)) {
        lampOut.visited = true;
        boardActor({ kind: 'absent', art: 'bekci' });
        emit('visitor');
      }
    }
  }

  function update() {
    tick++;
    if (tick === handAt && phase === 'road' && board.some(rider => rider?.kind === 'absent')) emit('hand');
    if (tick < holdUntil) return;
    if (doorQueued) pressDoor();
    if (ahead || stall || fork || ask) {
      if (ahead) aheadTick();
      else if (ask) askTick();
      else if (stall) stallTick();
      else forkTick();
      return;
    }
    elapsed++;
    switch (phase) {
      case 'road':
        if (elapsed === roundTick(TUNING.omenStart) && omens[roadLeg()] === 'breath') emit('breath');
        if (elapsed === roundTick(TUNING.radioStart) && calls[roadLeg()]) emit('radio', calls[roadLeg()]);
        roadEvent();
        if (ahead || stall || fork || ask || tick < holdUntil) break;
        if (phase === 'road' && elapsed % roundTick(rules.blinkEvery) === 0 &&
          board.some(rider => rider && rider.kind !== 'human')) blink();
        if (phase !== 'road' || elapsed < roundTick(roadDuration)) break;
        if (!initialRoad) stopIndex++;
        initialRoad = false;
        lampOut = slammed = fare = null;
        platform = [];
        switchTo('approach');
        break;
      case 'approach':
        if (elapsed < roundTick(TUNING.approach)) break;
        if (stopIndex === route.length) {
          nextUnload = roundTick(TUNING.dawnPause);
          switchTo('dawn');
        } else {
          beginOpening();
        }
        break;
      case 'opening':
        if (elapsed >= roundTick(TUNING.opening)) switchTo('open');
        break;
      case 'open':
        walkTick();
        if (night === 1 && stopIndex === 0 && elapsed >= platform[0].arrivalTick + roundTick(TUNING.garageGrace)) pressDoor();
        break;
      case 'closing':
        if (elapsed >= roundTick(TUNING.windowHit) && elapsed - 1 < roundTick(TUNING.windowHit) &&
            platform.some(actor => actor.status === 'waiting' && actor.near)) emit('window');
        // Pressing before the creature arrives always counts; it hits the glass instead.
        if (elapsed >= roundTick(TUNING.closing)) beginRoad();
        break;
      case 'dawn':
        if (elapsed >= nextUnload) {
          const seat = board.findIndex(rider => rider?.kind === 'human');
          if (seat < 0 && reunion && complete()) {
            // Everybody is home, and one more figure gets off after them.
            reunion = false;
            departures.push({ kind: 'driver', art: 'bekci', tick, last: true });
            nextUnload += roundTick(TUNING.dawnWalk);
            emit('driver');
          } else if (seat < 0) {
            ending = 'home';
            switchTo('result');
          } else {
            const last = count === 1;
            departures.push({ ...board[seat], tick, last: last && !(reunion && complete()) });
            delivered.push(board[seat].art);
            board[seat] = null;
            count--;
            humansHome++;
            nextUnload += roundTick(last ? reunion && complete() ? 1.6 : TUNING.dawnWalk : TUNING.unloadEvery);
            emit('alight');
          }
        }
        break;
      case 'strike':
        if (elapsed === roundTick(TUNING.strikeDark)) emit('reveal');
        if (elapsed >= roundTick(TUNING.strikeDark + TUNING.strikeLength)) switchTo('result');
        break;
    }
  }

  function distance(actor) {
    const duration = actor.arrivalTick - actor.delayTick;
    if (actor.closedDistance !== undefined) {
      const advance = phase === 'closing' ? elapsed / duration : roundTick(TUNING.closing) / duration;
      return actor.closedDistance - advance;
    }
    if (phase !== 'open') return 1;
    if (actor.path) return along(actor.path, clock(actor) * TUNING.fixedStep);
    return 1 - clamp((clock(actor) - actor.delayTick) / duration);
  }

  function step(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || phase === 'result') return;
    remainder += dt;
    const steps = Math.floor((remainder + 1e-9) / TUNING.fixedStep);
    remainder -= steps * TUNING.fixedStep;
    for (let index = 0; index < steps && phase !== 'result'; index++) update();
  }

  // Nobody lost on the way: everyone is either home already or still aboard.
  const complete = () => !losses.some(Boolean) && humansHome + board.filter(rider => rider?.kind === 'human').length === humansPossible;
  const passed = () => ending === 'home' && humansHome > 0 && humansHome * 2 >= humansPossible;

  function state() {
    return {
      night, round, cleared, stops: route.length, passed: passed(), complete: complete(), flashes, canLight: canLight(), lampOut: Boolean(lampOut), prying: Boolean(prying),
      alighting: alighting(), bell: bell ? { real: bell.real } : null, ahead: aheadOpen() ? { who: ahead.who } : null, stall: stallView(), ward,
      fork: forkOpen() ? { left: fork.left, closed: fork.closed } : null, tail: Boolean(tailView()?.near), crossed,
      ask: askOpen() ? { question: ask.question, right: ask.options.findIndex(option => option.right) } : null,
      fare: fare ? { old: fare.old, options: [...fare.options], change: fare.change, seat: board.indexOf(fare.giver) } : null,
      note: note ? { key: note.key, who: note.who, lie: note.lie } : null, delivered: [...delivered],
      phase, stopIndex, stopKind: route[stopIndex]?.kind ?? 'son', count,
      aboard: board.flatMap((rider, seat) => rider ? [{ seat, kind: rider.kind }] : []),
      outside: platform.filter(actor => actor.status === 'waiting').map(actor =>
        ({ kind: actor.kind, distance: Math.max(0, distance(actor)) })),
      doorOpen: phase === 'open' || (phase === 'dawn' && elapsed >= roundTick(TUNING.opening)), humansPossible, humansHome, ending
    };
  }

  function stallView() {
    if (!stall) return null;
    return {
      art: stall.art, needle: stall.sweep / roundTick(rules.sweep), from: stall.zone, to: stall.zone + TUNING.stallGrip,
      jam: stall.jam > 0, done: Boolean(stall.done), gap: clamp(stall.time / roundTick(rules.stallLimit)), time: stall.time * TUNING.fixedStep
    };
  }

  // The stranger comes closer while the minibus rolls, and slips past it once the horn sounds.
  function aheadView() {
    if (!ahead) return null;
    const { who, art, outcome, settled, time } = ahead;
    const near = at => 15 - 11 * clamp(at / roundTick(rules.aheadLength)) ** 1.25;
    const after = outcome ? (time - settled) / roundTick(TUNING.aheadAfter) : 0;
    const distance = near(outcome ? settled : time);
    return {
      who, art, outcome, after, time: time * TUNING.fixedStep, gap: clamp(time / roundTick(rules.aheadLength)),
      distance: outcome === 'stop' ? distance - Math.min(distance - 3.6, 2.4) * (1 - (1 - after) ** 3) : distance * (1 - after * 0.8),
      aside: outcome && outcome !== 'stop' ? after : 0,
      turn: Math.min(1, time / roundTick(TUNING.aheadTurn), outcome ? (settled + roundTick(TUNING.aheadAfter) - time) / roundTick(TUNING.aheadTurn) : 1)
    };
  }

  function askView() {
    if (!ask) return null;
    const { art, question, options, outcome, settled, time } = ask;
    const gap = clamp(time / roundTick(rules.askLength));
    const after = outcome ? (time - settled) / roundTick(outcome === 'right' ? TUNING.aheadAfter : TUNING.askLunge) : 0;
    const near = 9.5 - 5 * clamp((outcome ? settled : time) / roundTick(rules.askLength));
    const turn = roundTick(TUNING.aheadTurn);
    return {
      question, options, outcome, left: 1 - gap, ready: askOpen(),
      figure: {
        who: 'hunter', art, outcome, distance: outcome && outcome !== 'right' ? near - (near - 1.5) * clamp(after) ** 2 : near,
        aside: outcome === 'right' ? clamp(after) : 0,
        turn: Math.min(1, time / turn, outcome === 'right' ? (settled + roundTick(TUNING.aheadAfter) - time) / turn : 1)
      }
    };
  }

  function forkView() {
    if (!fork) return null;
    const { left, closed, choice, settled, time } = fork;
    const falling = choice === 'bridge' && closed;
    const after = choice ? (time - settled) / roundTick(falling ? TUNING.forkFall : TUNING.forkAfter) : 0;
    const turn = roundTick(TUNING.aheadTurn);
    return {
      left, choice, falling, after, time: time * TUNING.fixedStep, gap: clamp(time / roundTick(rules.forkLength)), open: forkOpen(),
      turn: Math.min(1, time / turn, choice && !falling ? (settled + roundTick(TUNING.forkAfter) - time) / turn : 1)
    };
  }

  function fareView() {
    if (!fare) return null;
    const { old, given, price, options, from } = fare;
    return { old, given, price, options, left: clamp(1 - (elapsed - from) / roundTick(rules.fareLength)), ready: elapsed - from >= roundTick(TUNING.fareGuard) && tick >= holdUntil };
  }

  // The old cassette warps near anything that is not a person.
  function tapeWarp() {
    if (item !== 'kaset') return -1;
    const outside = phase === 'open' ? Math.max(0, ...platform.map(actor => actor.kind !== 'human' && actor.status === 'waiting' &&
      elapsed >= actor.delayTick ? clamp(1.15 - distance(actor)) : 0)) : 0;
    return Math.max(outside, prying || stall ? 0.9 : 0, tailView()?.near ? 0.85 : 0, ahead && ahead.who !== 'human' ? 0.8 : 0,
      board.some(rider => rider && rider.kind !== 'human') ? 0.6 : 0);
  }

  function view() {
    const seconds = elapsed * TUNING.fixedStep;
    const tail = tailView();
    const asked = askView();
    const [met, split] = [aheadView() ?? asked?.figure, forkView()];
    const hunter = platform.find(actor => actor.kind === 'hunter' && actor.status === 'waiting');
    const hunterEta = hunter && phase === 'open' ? (hunter.arrivalTick - clock(hunter)) * TUNING.fixedStep : Infinity;
    const nextBlink = rules.blinkEvery - seconds % rules.blinkEvery;
    const roadDanger = phase === 'road' && board.slice(0, 3).some(rider => rider && rider.kind !== 'human') &&
      seconds + nextBlink < roadDuration + 0.001 && nextBlink <= TUNING.quietLead;
    const omenTime = seconds - TUNING.omenStart;
    const omen = phase === 'road' && omenTime >= 0 && omenTime < TUNING.omenLength ? omens[roadLeg()] : null;
    const waiting = platform.filter(actor => actor.status === 'waiting' && actor.kind !== 'hunter');
    const calm = phase === 'open' && route[stopIndex].calm && seconds < TUNING.bridgeWait;
    const slamTime = slammed ? (elapsed - slammed.from) * TUNING.fixedStep : -1;
    const slam = slamTime >= 0 && slamTime < TUNING.slamLength ? slamTime / TUNING.slamLength : -1;
    const flashTime = (elapsed - litFrom) * TUNING.fixedStep;
    return {
      phase, stopIndex, stopKind: route[stopIndex]?.kind ?? 'son', count, board, losses,
      humansPossible, humansHome, ending, face, calm, seconds, omen, omenTime,
      night, round, cleared: cleared + crossed, stopCount: route.length, stopNumber: before + stopIndex + 1 + (isEndless(night) ? crossed : 0), silent, delivered, passed: passed(), complete: complete(), flashes, maxFlashes,
      snow: rules.snow, item, ward, warded: clamp(1 - (tick - wardAt) * TUNING.fixedStep / TUNING.wardLength), tape: tapeWarp(),
      moving: phase === 'road' && tick >= holdUntil && !stall && ahead?.outcome !== 'stop' && (!ask || ask.outcome === 'right'),
      alighting: alighting(), standing: bell?.rider ? board.indexOf(bell.rider) : -1, stopLamp: Boolean(bell) && phase !== 'closing',
      ahead: met ?? null, ask: asked, winter, stall: stallView(), fork: split, front: Math.max(met?.turn ?? 0, split?.turn ?? 0), tail, onBridge: onBridge && phase === 'road',
      fare: fareView(), note: note && phase === 'road' ? { key: note.key, who: note.who, lie: note.lie, time: (elapsed - note.from) * TUNING.fixedStep, left: (roundTick(roadDuration) - elapsed) * TUNING.fixedStep } : null,
      canLight: canLight(), fearless: Boolean(lurking() && fearless(lurking())), lampOut: Boolean(lampOut),
      pry: phase === 'road' && prying ? pryGap() : -1, slam,
      pryDepth: prying ? pryGap() : slammed?.gap ?? 0,
      pryHunter: prying?.art ?? (slam >= 0 ? slammed.art : null),
      flash: lit() ? clamp(flashTime / 0.05) * clamp((TUNING.flashLength - flashTime) / 0.35) : 0,
      leaving: phase === 'road' && !initialRoad,
      coming: phase === 'open' && waiting.some(actor => elapsed >= actor.delayTick),
      hush: roadDanger || Boolean(stall || ask && ask.outcome !== 'right') || hunterEta <= TUNING.quietLead || phase === 'strike' ||
        phase === 'closing' && platform.some(actor => actor.near),
      danger: Math.max(1 - Math.min(1, hunterEta / 3.5), phase === 'road' ? pryGap() : 0, stallView()?.gap ?? 0, ahead && ahead.who !== 'human' ? 0.6 : 0, tail ? tail.gap * 0.5 : 0, ask && ask.outcome !== 'right' ? 0.35 + 0.65 * (1 - asked.left) : 0, split?.falling ? 1 : 0),
      heartbeat: board.slice(3, 6).some(rider => rider && rider.kind !== 'human'),
      glassHit: platform.some(actor => actor.near) ?
        phase === 'closing' ? seconds - TUNING.windowHit :
          phase === 'road' ? seconds + TUNING.closing - TUNING.windowHit : -1 : -1,
      time: tick * TUNING.fixedStep,
      windowHunter: hunter?.near ? hunter.art : null,
      door: phase === 'opening' || phase === 'dawn' ? clamp(seconds / TUNING.opening) : phase === 'open' ? 1 :
        phase === 'closing' ? 1 - clamp(seconds / TUNING.closing) :
          phase !== 'road' ? 0 : prying ? pryGap() * TUNING.pryGap : slam >= 0 ? slammed.gap * TUNING.pryGap * clamp(1 - slam * 4) : 0,
      canClose: phase === 'open' || phase === 'road' && Boolean(prying || aheadOpen() || forkOpen() || stall && !stall.jam && !stall.done),
      dark: tick < darkUntil, braking: tick < holdUntil,
      shake: clamp(1 - (tick - shakeAt) * TUNING.fixedStep / TUNING.cameraShake),
      hand: board.some(rider => rider?.kind === 'absent') &&
        phase === 'road' && tick >= handAt && (tick - handAt) * TUNING.fixedStep < TUNING.handLength
        ? (tick - handAt) * TUNING.fixedStep : -1,
      outside: platform.filter(actor => actor.status === 'waiting' &&
        ((phase === 'open' && elapsed >= actor.delayTick) ||
         (phase === 'opening' && actor.kind !== 'hunter' && actor.delayTick === 0) ||
         ((phase === 'closing' || phase === 'road' && seconds < TUNING.windowRelease) &&
          actor.closedDistance !== undefined)))
        .map(actor => ({
          kind: actor.kind, art: actor.art, index: actor.index, near: Boolean(actor.near),
          distance: clamp(distance(actor)),
          entry: phase === 'open' ? clamp(1 - (actor.arrivalTick - clock(actor)) * TUNING.fixedStep / TUNING.entrySlide) : 0
        })),
      departures: ['dawn', 'open', 'closing', 'road'].includes(phase) ? departures.flatMap(rider => {
        const age = (tick - rider.tick) * TUNING.fixedStep;
        if (age >= TUNING.dawnWalk) return [];
        return [{ ...rider, age, glancing: rider.last && age >= TUNING.dawnGlance && age < TUNING.dawnGlanceEnd }];
      }) : [],
      ejections: ejections.map(rider => ({ ...rider, age: (tick - rider.tick) * TUNING.fixedStep }))
    };
  }

  return { step, pressDoor, pressLight, tapSeat, pay, events, state, view, route, legs };
}
