import { createStops, seededRandom } from './stops.js';

// Durations in seconds. step() also takes seconds.
export const TUNING = Object.freeze({
  fixedStep: 0.01, roadEmpty: 4, roadFull: 6.5, roadFinal: 7.05,
  approach: 1, opening: 0.7, closing: 0.55, walkMin: 3, walkMax: 3.6,
  entrySlide: 0.28, hunterFirst: 2.2, hunterLater: 1.7,
  runFirst: 2.8, runSecond: 3.12, runLast: 3.45, bridgeWait: 2.4, bridgeWalk: 4.6, hunterReach: 0.45, humanReach: 0.3,
  garageGrace: 7, blinkEvery: 2.2, blinkLength: 0.25, ejectLength: 0.48,
  ejectDark: 0.24, handDelay: 0.08, handLength: 2.65, captionLength: 3.6,
  mirrorGrace: 0.75, strikeDark: 0.1, strikeLength: 0.8, unloadEvery: 0.7, dawnPause: 1.15, dawnWalk: 2.7, dawnGlance: 1.25, dawnGlanceEnd: 1.93,
  windowRide: 1, windowFade: 0.48,
  quietLead: 1.45, omenStart: 1.1, omenLength: 2.35, stalkFps: 8,
  footstepEvery: 0.46, windowHit: 0.35, windowRelease: 2.1, ejectionVisible: 2, cameraShake: 0.28
});

const backToFront = [6, 7, 8, 3, 4, 5, 0, 1, 2];
const roundTick = time => Math.round(time / TUNING.fixedStep);
const ceilTick = time => Math.ceil(time / TUNING.fixedStep - 1e-8);
const clamp = value => Math.max(0, Math.min(1, value));

export function createGame({ seed = 1, startStop = 1 } = {}) {
  const route = createStops(seed, TUNING);
  const first = Math.max(0, Math.min(route.length - 1, Math.trunc(startStop) - 1 || 0));
  const board = Array(9).fill(null);
  const events = [];
  const movedFrom = Array(9).fill(null);
  const omens = Array(6).fill(null);
  const kinds = ['figure', 'glance', 'breath', 'palm'];
  const random = seededRandom(seed ^ 0x5c9c64a1);
  const legs = [0, 1, 2, 3, 4, 5];
  for (let index = 0; index < 3; index++) {
    const leg = legs.splice(Math.floor(random() * legs.length), 1)[0];
    omens[leg] = kinds.splice(Math.floor(random() * kinds.length), 1)[0];
  }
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
  let darkUntil = 0;
  let handAt = -Infinity;
  let handShown = false;
  let shakeAt = -Infinity;
  let nextStep = 0;
  let nextUnload = 0;
  let roadDuration = TUNING.roadEmpty;
  const roadLeg = () => initialRoad ? 0 : stopIndex + 1;

  function emit(type, extras = {}) {
    events.push({ type, ...extras });
  }

  function switchTo(next) {
    phase = next;
    if (next === 'result') platform = [];
    elapsed = 0;
    emit(next, { stopIndex, stopKind: route[stopIndex]?.kind ?? 'son' });
  }

  function recordLoss(index) {
    losses[index] = (losses[index] ?? 0) + 1;
  }

  function fail(kind, art) {
    ending = kind;
    face = art;
    switchTo('strike');
    emit('caught', { kind });
  }

  function beginOpening() {
    platform = route[stopIndex].arrivals.map((actor, index) => ({
      ...actor, index,
      arrivalTick: ceilTick(actor.arrival), delayTick: ceilTick(actor.delay), status: 'waiting'
    }));
    nextStep = 0;
    doorQueued = false;
    forsaken = null;
    switchTo('opening');
  }

  function beginRoad() {
    // A seat denied to a person does not stay empty.
    if (forsaken) boardActor({ kind: 'absent', art: forsaken });
    forsaken = null;
    roadDuration = stopIndex === route.length - 1 ? TUNING.roadFinal :
      count ? TUNING.roadFull : TUNING.roadEmpty;
    switchTo('road');
  }

  function pressDoor() {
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

  function boardActor(actor) {
    actor.status = 'boarded';
    // Normal riders fill the front first, leaving room for a new arrival in the rear.
    const order = actor.kind === 'human' ? board : backToFront;
    const seat = actor.kind === 'human' ? order.indexOf(null) : order.find(index => !board[index]);
    board[seat] = { kind: actor.kind, art: actor.art, origin: stopIndex };
    count++;
    emit('board', { seat, kind: actor.kind });
  }

  function blink() {
    darkUntil = tick + roundTick(TUNING.blinkLength);
    emit('blink');
    for (let index = 0; index < board.length; index++) {
      const rider = board[index];
      if (!rider || rider.kind === 'human') continue;
      if (index < 3) {
        fail('mirror', 'yuz-yok');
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
      if (rider.kind === 'absent' && !handShown) {
        handShown = true;
        handAt = darkUntil + roundTick(TUNING.handDelay);
      }
    }
  }

  function walkTick() {
    for (const actor of platform) {
      if (actor.status !== 'waiting' || elapsed < actor.arrivalTick) continue;
      if (actor.kind === 'hunter') {
        fail('door', 'yuz-' + actor.art);
        return;
      }
      if (phase === 'open') boardActor(actor);
    }
    if (elapsed >= nextStep && platform.some(actor =>
      actor.status === 'waiting' && elapsed >= actor.delayTick)) {
      nextStep = elapsed + roundTick(TUNING.footstepEvery);
      emit('footstep');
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
        if (elapsed % roundTick(TUNING.blinkEvery) === 0 &&
          board.some(rider => rider && rider.kind !== 'human')) blink();
        if (phase !== 'road' || elapsed < roundTick(roadDuration)) break;
        if (!initialRoad) stopIndex++;
        initialRoad = false;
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
        if (stopIndex === 0 && elapsed >= platform[0].arrivalTick + roundTick(TUNING.garageGrace)) pressDoor();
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
    const progress = phase === 'open' ? (elapsed - actor.delayTick) / duration : 0;
    return 1 - clamp(progress);
  }

  function step(dt) {
    if (!Number.isFinite(dt) || dt <= 0 || phase === 'result') return;
    remainder += dt;
    const steps = Math.floor((remainder + 1e-9) / TUNING.fixedStep);
    remainder -= steps * TUNING.fixedStep;
    for (let index = 0; index < steps && phase !== 'result'; index++) update();
  }

  function state() {
    return {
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
    const hunterEta = hunter && phase === 'open' ? (hunter.arrivalTick - elapsed) * TUNING.fixedStep : Infinity;
    const nextBlink = TUNING.blinkEvery - seconds % TUNING.blinkEvery;
    const roadDanger = phase === 'road' && board.slice(0, 3).some(rider => rider && rider.kind !== 'human') &&
      seconds + nextBlink < roadDuration + 0.001 && nextBlink <= TUNING.quietLead;
    const omenTime = seconds - TUNING.omenStart;
    const omen = phase === 'road' && omenTime >= 0 && omenTime < TUNING.omenLength ? omens[roadLeg()] : null;
    const waiting = platform.filter(actor => actor.status === 'waiting' && actor.kind !== 'hunter');
    const calm = phase === 'open' && route[stopIndex].kind === 'kopru' && seconds < TUNING.bridgeWait;
    return {
      phase, stopIndex, stopKind: route[stopIndex]?.kind ?? 'son', count, board, losses,
      humansPossible, humansHome, ending, face, calm, seconds, omen, omenTime,
      leaving: phase === 'road' && !initialRoad,
      coming: phase === 'open' && waiting.some(actor => elapsed >= actor.delayTick),
      hush: roadDanger || hunterEta <= TUNING.quietLead || phase === 'strike' ||
        phase === 'closing' && platform.some(actor => actor.near),
      danger: 1 - Math.min(1, hunterEta / 3.5),
      heartbeat: board.slice(3, 6).some(rider => rider && rider.kind !== 'human'),
      glassHit: platform.some(actor => actor.near) ?
        phase === 'closing' ? seconds - TUNING.windowHit :
          phase === 'road' ? seconds + TUNING.closing - TUNING.windowHit : -1 : -1,
      time: tick * TUNING.fixedStep,
      windowHunter: hunter?.near ? hunter.art : null,
      door: phase === 'opening' || phase === 'dawn' ? clamp(seconds / TUNING.opening) : phase === 'open' ? 1 :
        phase === 'closing' ? 1 - clamp(seconds / TUNING.closing) : 0,
      canClose: phase === 'open',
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
          entry: phase === 'open' ? clamp(1 - (actor.arrivalTick - elapsed) * TUNING.fixedStep / TUNING.entrySlide) : 0
        })),
      departures: phase === 'dawn' ? departures.flatMap(rider => {
        const age = (tick - rider.tick) * TUNING.fixedStep;
        if (age >= TUNING.dawnWalk) return [];
        return [{ ...rider, age, glancing: rider.last && age >= TUNING.dawnGlance && age < TUNING.dawnGlanceEnd }];
      }) : [],
      ejections: ejections.map(rider => ({ ...rider, age: (tick - rider.tick) * TUNING.fixedStep }))
    };
  }

  return { step, pressDoor, tapSeat, events, state, view };
}
