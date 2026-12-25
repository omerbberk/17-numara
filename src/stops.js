import { nightRules } from './nights.js';

export const WALKERS = ['kadin', 'isci', 'yasli', 'ogrenci', 'hemsire', 'bekci'];
export const REVERSED = ['kadin', 'isci', 'ogrenci'];
export const HUNTERS = ['gulyabani', 'karakoncolos', 'alkarisi', 'hortlak', 'itbarak', 'carsamba'];
// Gulyabani ignores the headlights and Alkarisi waits for the rider, so neither can overtake one.
const OVERTAKERS = HUNTERS.filter(art => art !== 'gulyabani' && art !== 'alkarisi');
const OPEN_PLACES = ['mezarlik', 'fabrika', 'sahil', 'hastane', 'okul', 'pazar', 'istasyon'];
const QUIET_PLACES = ['kopru', 'tunel'];
// How many questions there are, and how many right and wrong answers each of them has.
export const RIDDLES = Object.freeze({ questions: 4, answers: 6 });
export const LOCATIONS = ['garaj', ...OPEN_PLACES, ...QUIET_PLACES, 'son'];

export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), value | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledBag(random, items) {
  const bag = [];
  let last;
  return (allowed = () => true) => {
    if (!bag.some(item => item !== last && allowed(item))) bag.push(...items);
    const choices = bag.filter(item => item !== last && allowed(item));
    last = choices[Math.floor(random() * choices.length)] ?? items[0];
    bag.splice(bag.indexOf(last), 1);
    return last;
  };
}

// Creatures keep the schedule of the night but each crosses the road in its own way.
// Returns [seconds, distance] points; the walk between them is always continuous.
export function crossing(art, delay, arrival, boarded, tuning) {
  const length = arrival - delay;
  // Runs, so it shows up late; with a rider still on the way it gives a little more warning.
  if (art === 'itbarak') return [[Math.max(delay, arrival - (boarded ? tuning.runTime : tuning.runTime + 0.6)), 1], [arrival, 0]];
  // Pretends to stop halfway.
  if (art === 'carsamba') return [[delay, 1], [delay + length * 0.38, 0.5], [delay + length * 0.58, 0.5], [arrival, 0]];
  // Stands still behind a walking rider and glides in once they are aboard.
  if (art === 'alkarisi' && boarded - delay > 1) {
    return [[delay, 1], [delay + (boarded - delay) * 0.7, 0.55], [boarded, 0.55], [arrival, 0]];
  }
  return [[delay, 1], [arrival, 0]];
}

const lieAbout = {
  tek: 'empty', takip: 'empty', kapis: 'empty', bekle: 'empty',
  inen: 'empty', telas: 'empty', aktarma: 'empty',
  cift: 'all', sahte: 'all', cifte: 'all', kos: 'all', kiyamet: 'all',
  tuzak: 'wait', grup: 'wait', zil: 'wait'
};

// What the dispatcher says about each stop. Later on somebody else is on the line, too.
function createCalls(random, stops, legs, rules, night) {
  const calls = legs.map((leg, index) => {
    const stop = stops[index];
    // At a fork the dispatcher talks about the road. Whoever leaves out the "over" wants the bridge.
    if (leg?.kind === 'fork') return { place: 'fork', message: leg.lie ? 'bridgeLie' : leg.closed ? 'bridgeClosed' : 'bridgeOpen', lie: leg.lie };
    if (!index || !stop || leg?.kind === 'lamp') return null;
    // Now and then the dispatcher cannot tell either, so "not sure" never gives a fake away.
    const unsure = stop.type === 'sahte' || night > 2 && ['takip', 'kapis'].includes(stop.type) && random() < 0.4;
    return { place: stop.kind, message: unsure ? 'unsure' : stop.type, lie: false };
  });
  const open = calls.flatMap((call, index) => call && call.place !== 'fork' ? [index] : []);
  for (let left = rules.lies ?? 0; left > 0 && open.length; left--) {
    // The first call of a night with lies is always one of them.
    const at = left === rules.lies ? 0 : Math.floor(random() * open.length);
    const [index] = open.splice(at, 1);
    calls[index] = { ...calls[index], message: lieAbout[stops[index].type], lie: true };
  }
  return calls;
}

export function createRoute(seed, night, tuning, round = 0, silent = false, winter = false) {
  const rules = nightRules(night, round, silent, winter);
  const random = seededRandom((seed ^ Math.imul(night + round * 16, 0x9e3779b1)) >>> 0);
  const pick = items => items[Math.floor(random() * items.length)];
  const nextHunter = shuffledBag(random, HUNTERS);
  const nextOpenPlace = shuffledBag(random, OPEN_PLACES);
  const nextQuietPlace = shuffledBag(random, QUIET_PLACES);
  // Everyone aboard is a different person; the old man is saved for the quiet stop.
  const crowd = WALKERS.filter(art => art !== 'yasli');
  const people = [];
  let nextFake = null;

  const human = (arrival, delay = 0, art) => {
    art ??= crowd.length ? crowd.splice(Math.floor(random() * crowd.length), 1)[0] : 'yasli';
    people.push(art);
    return { kind: 'human', art, arrival, delay };
  };
  const fake = arrival => {
    let kind = nextFake ?? pick(rules.fakes);
    nextFake = null;
    if (kind === 'copy' && !people.length) kind = 'absent';
    const others = WALKERS.filter(art => art !== people.at(-1));
    // A copy walks in as somebody who is already sitting inside.
    const art = kind === 'copy' ? people[0] : pick(kind === 'reversed' ? REVERSED : others);
    return { kind, art, arrival, delay: 0 };
  };
  const hunter = (arrival, delay = 0, boarded = 0) => {
    const overtakes = arrival < boarded;
    const art = nextHunter(name => !overtakes || OVERTAKERS.includes(name));
    const path = crossing(art, delay, arrival, overtakes ? 0 : boarded, tuning);
    const actor = { kind: 'hunter', art, arrival, delay: path[0][0], path };
    // Karakoncolos calls out in a borrowed voice to keep the door open.
    if (art === 'karakoncolos') actor.lure = overtakes || !boarded ? actor.delay + 0.7 : Math.max(boarded, delay) + 0.3;
    return actor;
  };
  const stroll = () => tuning.walkMin + random() * (tuning.walkMax - tuning.walkMin);
  const { margin } = rules;
  const { bridgeWait, bridgeWalk, slowWalk, overtake, alightAt } = tuning;
  // A later start means the creature passes the rider closer to the door.
  const chaseDelay = rules.chase;

  const types = {
    // One rider and nothing else.
    tek: () => [human(stroll())],
    // A creature follows the rider.
    takip: () => {
      const rider = human(stroll());
      return [rider, hunter(rider.arrival + margin, 0, rider.arrival)];
    },
    // Two riders board and one of them is not a person.
    cift: () => {
      const rider = human(tuning.walkMin);
      const other = fake(tuning.walkMax);
      if (night >= 4 && random() < 0.5) [rider.arrival, other.arrival] = [other.arrival, rider.arrival];
      return [rider, other];
    },
    sahte: () => [fake(stroll())],
    cifte: () => [fake(tuning.walkMin), fake(tuning.walkMax)],
    // Nobody shows up at first.
    bekle: () => [human(bridgeWait + bridgeWalk, bridgeWait, 'yasli')],
    tuzak: () => [hunter(bridgeWait + tuning.walkMin + margin, bridgeWait)],
    // The creature is faster than the rider: only the headlights can hold it.
    kapis: () => [human(slowWalk), hunter(slowWalk - overtake, chaseDelay, slowWalk)],
    // Somebody aboard rings the bell and gets off; the door has to stay open for them.
    inen: () => [hunter(alightAt.inen + margin, 0.3, alightAt.inen)],
    telas: () => [hunter(alightAt.telas - overtake, chaseDelay * 0.7, alightAt.telas)],
    aktarma: () => {
      const rider = human(stroll());
      return [rider, hunter(rider.arrival + margin, 0.4, rider.arrival)];
    },
    // The bell rings but nobody stands up.
    zil: () => [hunter(tuning.walkMin + margin, 0.3)],
    grup: () => [human(tuning.runFirst), human(tuning.runLast), hunter(tuning.runLast + margin, 0, tuning.runLast)],
    kos: () => [human(tuning.runFirst), fake(tuning.runSecond), human(tuning.runLast), hunter(tuning.runLast + margin, 0, tuning.runLast)],
    kiyamet: () => [human(tuning.runFirst), fake(tuning.runSecond), human(slowWalk), hunter(slowWalk - overtake, chaseDelay, slowWalk)]
  };

  const buildStop = (entry, index) => {
    const [type, forced] = pick(entry.split('|')).split(':');
    nextFake = forced ?? null;
    const calm = type === 'bekle' || type === 'tuzak';
    const arrivals = types[type]();
    if (night > 1 && !arrivals.some(actor => actor.kind === 'hunter')) {
      // Dawdling with the door open always ends badly.
      const last = Math.max(...arrivals.map(actor => actor.arrival));
      arrivals.push({ ...hunter(last + tuning.dawdle, last + 1.2, last), late: true });
    }
    const stop = { kind: index === 0 ? 'garaj' : calm ? nextQuietPlace() : nextOpenPlace(), type, calm, arrivals };
    if (type === 'zil' || alightAt[type]) stop.bell = { alightAt: alightAt[type] ?? 0 };
    return stop;
  };
  const stops = rules.stops.map(buildStop);

  // legs[0] leads to the first stop, legs[n] follows stop n.
  const legs = Array(stops.length + 1).fill(null);
  // Whoever stands on the road: a person who still fits into the story, a creature, or a turned back.
  if (!people.includes('yasli')) crowd.push('yasli');
  const strangers = [];
  const stranger = () => {
    if (!strangers.length) strangers.push(...['human', 'hunter', 'reversed'].filter(who => who !== 'human' || crowd.length));
    const who = strangers.splice(rules.lesson === 'ahead' && crowd.length && !legs[1] ? 0 : Math.floor(random() * strangers.length), 1)[0];
    return { who, art: who === 'human' ? human(0).art : who === 'reversed' ? pick(REVERSED) : nextHunter() };
  };
  const faked = index => stops[index - 1].arrivals.some(actor => !['human', 'hunter'].includes(actor.kind));
  // At least every other fork can be trusted, and the first one always.
  const forks = [];
  const fork = (index, first) => {
    if (!forks.length) forks.push({ closed: true, lie: true }, { closed: false, lie: false }, { closed: true, lie: false });
    const { closed, lie } = first ? { closed: true, lie: false } : forks.splice(Math.floor(random() * forks.length), 1)[0];
    // The long way has one more stop. Once everybody has been met, only strangers wait there.
    const extra = buildStop(crowd.length > 1 ? 'takip|cift|tek' : 'sahte|cifte', 1);
    const near = [stops[index - 1].kind, stops[index]?.kind];
    extra.kind = pick(OPEN_PLACES.filter(place => !near.includes(place)));
    return { kind: 'fork', closed, lie: lie && !silent, left: random() < 0.5 ? 'bridge' : 'long', extra };
  };
  // Karakoncolos asks where you come from and where you go. Only one of the answers has the right word in it.
  const nextQuestion = shuffledBag(random, [...Array(RIDDLES.questions).keys()]);
  const riddle = () => {
    const wrong = [...Array(RIDDLES.answers).keys()];
    const options = [false, false].map(right => ({ right, text: wrong.splice(Math.floor(random() * wrong.length), 1)[0] }));
    options.splice(Math.floor(random() * 3), 0, { right: true, text: Math.floor(random() * RIDDLES.answers) });
    return { kind: 'ask', art: 'karakoncolos', question: nextQuestion(), options };
  };
  const build = (kind, index, first) => {
    if (kind === 'ask') return riddle();
    if (kind === 'ahead') return { kind, ...stranger() };
    if (kind === 'fork') return fork(index, first);
    if (kind === 'fare' || kind === 'note' || kind === 'tail') return { kind };
    return { kind, art: stops[index - 1].arrivals.find(actor => actor.kind === 'hunter')?.art ?? nextHunter() };
  };
  const place = kind => {
    const free = legs.flatMap((leg, index) => index && !leg && !stops[index]?.bell ? [index] : []);
    if (!free.length) return;
    // Some of it only matters with a stranger aboard, the rest should not come right after one.
    const wanted = free.filter(index => ['fare', 'note', 'tail'].includes(kind) === faked(index));
    // The first question comes early, so nobody has to wait for it.
    const index = kind === 'ask' && !legs.some(leg => leg?.kind === 'ask') ? free[0] : pick(wanted.length ? wanted : free);
    legs[index] = build(kind, index, false);
  };
  if (rules.lesson) legs[1] = build(rules.lesson, 1, true);
  for (const kind of ['ask', 'tail', 'pry', 'lamp', 'stall', 'ahead', 'fork', 'note', 'fare']) {
    for (let left = rules[kind] - (rules.lesson === kind ? 1 : 0); left > 0; left--) place(kind);
  }
  const calls = createCalls(seededRandom((seed ^ Math.imul(night + round * 16, 0x27d4eb2f)) >>> 0), stops, legs, rules, night);
  return { night, rules, stops, legs, calls: silent ? calls.map(() => null) : calls };
}
