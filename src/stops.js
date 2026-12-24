import { nightRules } from './nights.js';

export const WALKERS = ['kadin', 'isci', 'yasli', 'ogrenci', 'hemsire', 'bekci'];
export const REVERSED = ['kadin', 'isci', 'ogrenci'];
export const HUNTERS = ['gulyabani', 'karakoncolos', 'alkarisi', 'hortlak', 'itbarak', 'carsamba'];
const OPEN_PLACES = ['mezarlik', 'fabrika', 'sahil', 'hastane', 'okul', 'pazar', 'istasyon'];
const QUIET_PLACES = ['kopru', 'tunel'];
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

export function createRoute(seed, night, tuning) {
  const rules = nightRules(night);
  const random = seededRandom((seed ^ Math.imul(night, 0x9e3779b1)) >>> 0);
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
  const hunter = (arrival, delay = 0) => ({ kind: 'hunter', art: nextHunter(), arrival, delay });
  const stroll = () => tuning.walkMin + random() * (tuning.walkMax - tuning.walkMin);
  const { margin } = rules;
  const { bridgeWait, bridgeWalk, slowWalk, overtake } = tuning;
  // A later start means the creature passes the rider closer to the door.
  const chaseDelay = rules.chase;

  const types = {
    // One rider and nothing else.
    tek: () => [human(stroll())],
    // A creature follows the rider.
    takip: () => {
      const rider = human(stroll());
      return [rider, hunter(rider.arrival + margin)];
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
    kapis: () => [human(slowWalk), hunter(slowWalk - overtake, chaseDelay)],
    sikisik: () => [human(tuning.walkMin), human(slowWalk), hunter(slowWalk - overtake, chaseDelay)],
    grup: () => [human(tuning.runFirst), human(tuning.runLast), hunter(tuning.runLast + margin)],
    kos: () => [human(tuning.runFirst), fake(tuning.runSecond), human(tuning.runLast), hunter(tuning.runLast + margin)],
    kiyamet: () => [human(tuning.runFirst), fake(tuning.runSecond), human(slowWalk), hunter(slowWalk - overtake, chaseDelay)]
  };

  const stops = rules.stops.map((entry, index) => {
    const [type, forced] = pick(entry.split('|')).split(':');
    nextFake = forced ?? null;
    const calm = type === 'bekle' || type === 'tuzak';
    const arrivals = types[type]();
    if (night > 1 && !arrivals.some(actor => actor.kind === 'hunter')) {
      // Dawdling with the door open always ends badly.
      const last = Math.max(...arrivals.map(actor => actor.arrival));
      arrivals.push({ ...hunter(last + tuning.dawdle, last + 1.2), late: true });
    }
    return { kind: index === 0 ? 'garaj' : calm ? nextQuietPlace() : nextOpenPlace(), type, calm, arrivals };
  });

  // legs[0] leads to the first stop, legs[n] follows stop n.
  const legs = Array(stops.length + 1).fill(null);
  const place = kind => {
    const free = legs.flatMap((leg, index) => index && !leg ? [index] : []);
    const quiet = free.filter(index => !stops[index - 1].arrivals.some(actor => !['human', 'hunter'].includes(actor.kind)));
    const index = pick(quiet.length ? quiet : free);
    legs[index] = { kind, art: stops[index - 1].arrivals.find(actor => actor.kind === 'hunter')?.art ?? nextHunter() };
  };
  if (rules.lesson) legs[1] = { kind: rules.lesson, art: stops[0].arrivals.find(actor => actor.kind === 'hunter')?.art ?? nextHunter() };
  for (const kind of ['pry', 'lamp']) {
    for (let left = rules[kind] - (rules.lesson === kind ? 1 : 0); left > 0; left--) place(kind);
  }
  return { night, rules, stops, legs };
}
