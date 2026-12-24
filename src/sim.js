import { createRoute, seededRandom } from './stops.js';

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

export function createGame({ seed = 1, startStop = 1, night = 1, round = 0 } = {}) {
  const { rules, legs, calls, stops: route } = createRoute(seed, night, TUNING, round);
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
  const said = [];
  const losses = [];
  const humansPossible = route.slice(first).reduce((sum, stop) =>
    sum + stop.arrivals.filter(actor => actor.kind === 'human').length, 0);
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
  let flashes = rules.flashes;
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

  function fail(kind, art, culprit) {
    ending = kind;
    face = art;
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
    prying = slammed = lampOut = null;
    cleared++;
    clinging = rules.pry && platform.some(actor => actor.art === 'hortlak' && actor.kind === 'hunter' && actor.near) ? 'hortlak' : null;
    roadDuration = stopIndex === route.length - 1 ? TUNING.roadFinal :
      count || legEvent() ? TUNING.roadFull : TUNING.roadEmpty;
    switchTo('road');
  }

  function pressDoor() {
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

  function canLight() {
    if (phase === 'road') return Boolean(lampOut);
    const hunter = lurking();
    return Boolean(hunter && !fearless(hunter) && flashes > 0 && !lit());
  }

  function pressLight() {
    if (!canLight()) return false;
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
    if (!['road', 'approach', 'opening', 'open', 'closing'].includes(phase) || tick < holdUntil) return false;
    const recent = movedFrom[index];
    const movedSeat = recent && tick - recent.tick <= roundTick(TUNING.mirrorGrace)
      ? board.indexOf(recent.rider) : -1;
    const seat = movedSeat >= 0 ? movedSeat : index;
    const rider = board[seat];
    if (!rider) return false;
    board[seat] = null;
    if (movedSeat >= 0) movedFrom[index] = null;
    count--;
    holdUntil = tick + roundTick(TUNING.ejectLength);
    darkUntil = Math.max(darkUntil, tick + roundTick(TUNING.ejectDark));
    shakeAt = tick;
    ejections = [{ ...rider, tick }];
    if (rider.kind === 'human') recordLoss(rider.origin);
    emit('eject', { kind: rider.kind });
    return true;
  }

  // Everyone has something to say. An impostor only repeats what it has heard from the others.
  function speak(rider) {
    if (rider.kind === 'human') {
      said.push({ voice: rider.art, line: Math.floor(tongue() * 2) });
      emit('speak', { ...said.at(-1), echo: false });
      return;
    }
    const heard = rider.kind === 'copy' ? said.find(({ voice }) => voice === rider.art) : null;
    const line = heard ?? said[Math.floor(tongue() * said.length)];
    if (line) emit('speak', { ...line, echo: true });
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

  function walkTick() {
    for (const actor of platform) {
      if (actor.kind === 'hunter') {
        if (elapsed === Math.max(1, actor.delayTick)) emit('meet', { art: actor.art });
        if (elapsed === actor.lureTick) emit('speak', { voice: said.at(-1)?.voice ?? 'yasli', line: 'lure', echo: false });
        if (lit() && !fearless(actor) && elapsed >= actor.delayTick) actor.held++;
      }
      if (night > 1 && actor.kind === 'hunter' && elapsed === actor.delayTick &&
          platform.some(other => other.kind !== 'hunter' && other.status === 'waiting' && other.arrivalTick > actor.arrivalTick)) {
        emit('overtake');
      }
      if (actor.status !== 'waiting' || clock(actor) < actor.arrivalTick) continue;
      if (actor.kind === 'hunter') {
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

  function roadEvent() {
    const event = legEvent();
    if (event?.kind === 'pry') {
      if (elapsed === roundTick(TUNING.pryStart)) {
        prying = { from: elapsed, art: event.art };
        emit('pry', { art: event.art });
      }
      if (prying && elapsed - prying.from >= roundTick(rules.pryLength)) fail('door', 'yuz-' + event.art, event.art);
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
    elapsed++;
    switch (phase) {
      case 'road':
        if (elapsed === roundTick(TUNING.omenStart) && omens[roadLeg()] === 'breath') emit('breath');
        if (elapsed === roundTick(TUNING.radioStart) && calls[roadLeg()]) emit('radio', calls[roadLeg()]);
        roadEvent();
        if (phase === 'road' && elapsed % roundTick(rules.blinkEvery) === 0 &&
          board.some(rider => rider && rider.kind !== 'human')) blink();
        if (phase !== 'road' || elapsed < roundTick(roadDuration)) break;
        if (!initialRoad) stopIndex++;
        initialRoad = false;
        lampOut = slammed = null;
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
          if (seat < 0) {
            ending = 'home';
            switchTo('result');
          } else {
            const last = count === 1;
            departures.push({ ...board[seat], tick, last });
            board[seat] = null;
            count--;
            humansHome++;
            nextUnload += roundTick(last ? TUNING.dawnWalk : TUNING.unloadEvery);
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

  const passed = () => ending === 'home' && humansHome > 0 && humansHome * 2 >= humansPossible;

  function state() {
    return {
      night, round, cleared, stops: route.length, passed: passed(), flashes, canLight: canLight(), lampOut: Boolean(lampOut), prying: Boolean(prying),
      phase, stopIndex, stopKind: route[stopIndex]?.kind ?? 'son', count,
      aboard: board.flatMap((rider, seat) => rider ? [{ seat, kind: rider.kind }] : []),
      outside: platform.filter(actor => actor.status === 'waiting').map(actor =>
        ({ kind: actor.kind, distance: Math.max(0, distance(actor)) })),
      doorOpen: phase === 'open' || (phase === 'dawn' && elapsed >= roundTick(TUNING.opening)), humansPossible, humansHome, ending
    };
  }

  function view() {
    const seconds = elapsed * TUNING.fixedStep;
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
      night, round, cleared, stopCount: route.length, passed: passed(), flashes, maxFlashes: rules.flashes,
      canLight: canLight(), fearless: Boolean(lurking() && fearless(lurking())), lampOut: Boolean(lampOut),
      pry: phase === 'road' && prying ? pryGap() : -1, slam,
      pryDepth: prying ? pryGap() : slammed?.gap ?? 0,
      pryHunter: prying?.art ?? (slam >= 0 ? slammed.art : null),
      flash: lit() ? clamp(flashTime / 0.05) * clamp((TUNING.flashLength - flashTime) / 0.35) : 0,
      leaving: phase === 'road' && !initialRoad,
      coming: phase === 'open' && waiting.some(actor => elapsed >= actor.delayTick),
      hush: roadDanger || hunterEta <= TUNING.quietLead || phase === 'strike' ||
        phase === 'closing' && platform.some(actor => actor.near),
      danger: Math.max(1 - Math.min(1, hunterEta / 3.5), phase === 'road' ? pryGap() : 0),
      heartbeat: board.slice(3, 6).some(rider => rider && rider.kind !== 'human'),
      glassHit: platform.some(actor => actor.near) ?
        phase === 'closing' ? seconds - TUNING.windowHit :
          phase === 'road' ? seconds + TUNING.closing - TUNING.windowHit : -1 : -1,
      time: tick * TUNING.fixedStep,
      windowHunter: hunter?.near ? hunter.art : null,
      door: phase === 'opening' || phase === 'dawn' ? clamp(seconds / TUNING.opening) : phase === 'open' ? 1 :
        phase === 'closing' ? 1 - clamp(seconds / TUNING.closing) :
          phase !== 'road' ? 0 : prying ? pryGap() * TUNING.pryGap : slam >= 0 ? slammed.gap * TUNING.pryGap * clamp(1 - slam * 4) : 0,
      canClose: phase === 'open' || phase === 'road' && Boolean(prying),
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
      departures: phase === 'dawn' ? departures.flatMap(rider => {
        const age = (tick - rider.tick) * TUNING.fixedStep;
        if (age >= TUNING.dawnWalk) return [];
        return [{ ...rider, age, glancing: rider.last && age >= TUNING.dawnGlance && age < TUNING.dawnGlanceEnd }];
      }) : [],
      ejections: ejections.map(rider => ({ ...rider, age: (tick - rider.tick) * TUNING.fixedStep }))
    };
  }

  return { step, pressDoor, pressLight, tapSeat, events, state, view };
}
