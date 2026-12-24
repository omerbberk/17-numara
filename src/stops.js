export const WALKERS = ['kadin', 'isci', 'yasli', 'ogrenci', 'hemsire', 'bekci'];
export const REVERSED = ['kadin', 'isci', 'ogrenci'];
export const HUNTERS = ['gulyabani', 'karakoncolos', 'alkarisi'];
export const LOCATIONS = ['garaj', 'mezarlik', 'fabrika', 'kopru', 'sahil', 'son'];

export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), value | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStops(seed, tuning) {
  const random = seededRandom(seed);
  const pick = items => items[Math.floor(random() * items.length)];
  // Everyone aboard is a different person; the old man is saved for the underpass.
  const crowd = WALKERS.filter(art => art !== 'yasli');
  const nextPerson = () => crowd.length ? crowd.splice(Math.floor(random() * crowd.length), 1)[0] : 'yasli';
  const human = (arrival = tuning.walkMin + random() * (tuning.walkMax - tuning.walkMin), art = nextPerson()) =>
    ({ kind: 'human', art, arrival, delay: 0 });
  // Creatures come out of a shuffled bag, so a run never repeats one early.
  const bag = [];
  const hunter = arrival => {
    if (!bag.length) bag.push(...HUNTERS);
    return { kind: 'hunter', art: bag.splice(Math.floor(random() * bag.length), 1)[0], arrival, delay: 0 };
  };
  const garageHuman = human();
  const graveHuman = human();
  const factoryHuman = human(tuning.walkMin);
  const absent = { ...human(tuning.walkMax, pick(WALKERS.filter(art => art !== factoryHuman.art))), kind: 'absent' };
  const bridge = {
    kind: 'kopru',
    arrivals: [{
      ...human(tuning.bridgeWait + tuning.bridgeWalk, 'yasli'),
      delay: tuning.bridgeWait
    }]
  };
  const coast = {
    kind: 'sahil',
    arrivals: [
      human(tuning.runFirst),
      { ...human(tuning.runSecond, pick(REVERSED)), kind: 'reversed' },
      human(tuning.runLast),
      hunter(tuning.runLast + tuning.hunterLater)
    ]
  };
  if (random() < 0.24) {
    bridge.arrivals = [hunter(tuning.bridgeWait + tuning.bridgeWalk + tuning.hunterLater)];
    bridge.arrivals[0].delay = tuning.bridgeWait;
  }
  const lastStops = random() < 0.5 ? [bridge, coast] : [coast, bridge];

  return [
    { kind: 'garaj', arrivals: [garageHuman] },
    { kind: 'mezarlik', arrivals: [graveHuman, hunter(graveHuman.arrival + tuning.hunterFirst)] },
    { kind: 'fabrika', arrivals: [factoryHuman, absent] },
    ...lastStops
  ];
}
