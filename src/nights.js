// Every night adds one rule, some more stops and a little less time to react.
// Stop types are described in stops.js; "a|b" picks one of the two per run.
export const NIGHTS = Object.freeze([
  {
    stops: ['tek', 'takip', 'cift:absent', 'grup'], fakes: ['absent'],
    margin: 2.4, blinkEvery: 2.2, flashes: 0
  },
  {
    stops: ['tek', 'kapis', 'cift:reversed', 'bekle|tuzak', 'grup'], fakes: ['reversed'],
    margin: 2, chase: 0.6, blinkEvery: 2.1, flashes: 3
  },
  // Somebody rings the bell and has to get off first.
  {
    stops: ['tek', 'inen', 'takip', 'cift', 'zil', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.85, chase: 0.7, blinkEvery: 2.03, flashes: 3
  },
  // Something pries at the door on the road.
  {
    stops: ['tek', 'cift', 'kapis', 'inen', 'sahte', 'bekle|tuzak', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.65, chase: 0.85, blinkEvery: 1.95, flashes: 3, pry: 2, pryLength: 2.9, lesson: 'pry'
  },
  // Snow: people leave footprints, nothing else does.
  {
    stops: ['tek', 'sahte', 'takip', 'cift', 'aktarma', 'zil', 'cifte', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.52, chase: 0.92, blinkEvery: 1.86, flashes: 3, pry: 2, pryLength: 2.7, snow: true
  },
  // Somebody stands on the road.
  {
    stops: ['tek', 'kapis', 'cift', 'inen|zil', 'sahte', 'bekle|tuzak', 'takip', 'cifte'], fakes: ['absent', 'reversed'],
    margin: 1.42, chase: 1, blinkEvery: 1.86, flashes: 3, pry: 1, pryLength: 2.6, ahead: 3, aheadLength: 2.9, lesson: 'ahead'
  },
  // Riders pay on the way, and some of the money is long out of use.
  {
    stops: ['takip', 'cift', 'kapis', 'sahte', 'zil|inen', 'cift', 'tuzak', 'cifte'], fakes: ['absent', 'reversed'],
    margin: 1.38, chase: 1.02, blinkEvery: 1.86, flashes: 4, pry: 1, pryLength: 2.55,
    ahead: 1, aheadLength: 2.8, fare: 3, fareLength: 5.2, lesson: 'fare'
  },
  // The lamp dies, and a copy of somebody aboard gets on.
  {
    stops: ['takip', 'cift:copy', 'kapis', 'sahte', 'telas', 'tuzak', 'zil', 'inen', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.32, chase: 1.05, blinkEvery: 1.86, flashes: 4, pry: 1, pryLength: 2.5, lamp: 2, lampLimit: 3.2,
    ahead: 1, aheadLength: 2.7, lesson: 'lamp'
  },
  // The engine stalls.
  {
    stops: ['kapis', 'cift:copy', 'sahte', 'zil', 'takip', 'cifte', 'telas', 'sahte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.27, chase: 1.08, blinkEvery: 1.85, flashes: 4, pry: 1, pryLength: 2.4, lamp: 1, lampLimit: 3,
    ahead: 1, aheadLength: 2.6, stall: 2, stallLimit: 7.5, sweep: 1.5, lesson: 'stall'
  },
  // Somebody writes on the fogged window.
  {
    stops: ['takip', 'cift:copy', 'sahte', 'kapis', 'cifte', 'zil|telas', 'sahte', 'tuzak', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.24, chase: 1.1, blinkEvery: 1.85, flashes: 4, pry: 1, pryLength: 2.35, lamp: 1, lampLimit: 2.9,
    fare: 1, fareLength: 4.6, stall: 1, stallLimit: 7.2, sweep: 1.45, note: 3
  },
  // Somebody else is on the radio.
  {
    stops: ['kapis', 'cift', 'sahte', 'tuzak', 'aktarma', 'sahte', 'zil|telas', 'cifte', 'bekle|tuzak', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.19, chase: 1.14, blinkEvery: 1.84, flashes: 4, pry: 1, pryLength: 2.25, lamp: 1, lampLimit: 2.8,
    ahead: 1, aheadLength: 2.45, stall: 1, stallLimit: 7, sweep: 1.4, note: 1, lies: 3
  },
  // The road splits, and the short way leads over the bridge.
  {
    stops: ['kapis', 'cift', 'sahte', 'takip', 'tuzak', 'zil', 'telas', 'inen', 'bekle|tuzak', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.15, chase: 1.17, blinkEvery: 1.84, flashes: 5, pry: 1, pryLength: 2.2, lamp: 1, lampLimit: 2.7,
    fare: 1, fareLength: 4.2, note: 1, lies: 2, fork: 2, forkLength: 4.6, lesson: 'fork'
  },
  // The same minibus shows up in the mirror.
  {
    stops: ['kapis', 'cift', 'sahte', 'tuzak', 'takip', 'cifte', 'telas', 'cift', 'zil|inen', 'tuzak', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.1, chase: 1.2, blinkEvery: 1.84, flashes: 5, pry: 1, pryLength: 2.1, lamp: 1, lampLimit: 2.6,
    stall: 1, stallLimit: 6.8, sweep: 1.35, lies: 3, fork: 1, forkLength: 4.1, tail: 3, tailLength: 1.7
  },
  {
    stops: ['kapis', 'cift', 'tuzak', 'cifte', 'telas', 'sahte', 'kapis', 'zil|inen', 'sahte', 'bekle|tuzak', 'sahte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.05, chase: 1.25, blinkEvery: 1.83, flashes: 6, pry: 1, pryLength: 2, lamp: 1, lampLimit: 2.5,
    ahead: 1, aheadLength: 2.3, stall: 1, stallLimit: 6.5, sweep: 1.3, lies: 3, snow: true,
    fare: 1, fareLength: 3.8, note: 1, fork: 1, forkLength: 3.8, tail: 2, tailLength: 1.8
  }
].map(rules => Object.freeze({
  ask: 0, pry: 0, lamp: 0, ahead: 0, stall: 0, lies: 0, fare: 0, note: 0, fork: 0, tail: 0, snow: false, ...rules
})));

// The night after the last one never ends: it is a chain of ever harder rounds.
export const ENDLESS = NIGHTS.length + 1;
// One route a day, the same for everybody. It starts gently and never ends either.
export const DAILY = NIGHTS.length + 2;
const dailyNights = [3, 6, 8, 11, 13];

export const isEndless = night => night >= ENDLESS;

function endlessRules(round) {
  return {
    stops: ['tek|takip', 'cift|sahte', 'kapis', 'inen|zil|telas', 'bekle|tuzak', 'cifte|sahte', 'grup|kos|kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: Math.max(0.9, 1.6 - round * 0.12), chase: Math.min(1.3, 0.95 + round * 0.06),
    blinkEvery: Math.max(1.5, 2 - round * 0.08), flashes: 4,
    pry: Math.min(2, 1 + round), pryLength: Math.max(1.8, 2.9 - round * 0.2),
    lamp: 1, lampLimit: Math.max(2.2, 3.4 - round * 0.2),
    ahead: 1, aheadLength: Math.max(2, 2.9 - round * 0.12),
    // The rest takes turns, so no two rounds in a row feel the same.
    stall: round % 3 === 1 ? 1 : 0, stallLimit: Math.max(5.5, 7.5 - round * 0.25), sweep: Math.max(1.05, 1.5 - round * 0.06),
    fork: round % 3 === 2 ? 1 : 0, forkLength: Math.max(3, 4.4 - round * 0.15),
    tail: round % 2 ? 1 : 0, tailLength: Math.min(1.9, 1.6 + round * 0.04),
    fare: round % 3 === 0 ? 1 : 0, fareLength: Math.max(3.2, 5 - round * 0.2), note: round % 2 ? 0 : 1,
    lies: Math.min(3, 1 + round), snow: round % 2 === 1
  };
}

export function clampNight(night) {
  return Math.min(ENDLESS, Math.max(1, Math.trunc(Number(night)) || 1));
}

// From Christmas to Epiphany the old stories let Karakoncolos out on the roads.
export function isWinter(day) {
  const date = day % 10000;
  return date >= 1225 || date <= 106;
}

export function nightRules(night, round = 0, silent = false, winter = false) {
  if (night === DAILY) {
    const rules = round < dailyNights.length ? NIGHTS[dailyNights[round] - 1] : endlessRules(round - dailyNights.length + 2);
    return winter ? { ...rules, snow: true, ask: round ? 1 : 2, askLength: Math.max(3.6, 7 - round * 0.6) } : rules;
  }
  const rules = clampNight(night) === ENDLESS ? endlessRules(round) : NIGHTS[clampNight(night) - 1];
  return silent ? quiet(rules) : rules;
}

// The silent run: nobody on the radio, no hints, and a little less time for everything.
function quiet(rules) {
  const { margin, blinkEvery, pryLength, lampLimit, aheadLength, stallLimit, fareLength, forkLength } = rules;
  return {
    ...rules, lies: 0, margin: margin * 0.94, blinkEvery: blinkEvery * 0.96, pryLength: pryLength * 0.92, lampLimit: lampLimit * 0.92,
    aheadLength: aheadLength * 0.92, stallLimit: stallLimit * 0.95, fareLength: fareLength * 0.92, forkLength: forkLength * 0.92
  };
}

// Which night a captioned hint should be judged by.
export function hintNight(night, round) {
  return night === DAILY ? dailyNights[round] ?? ENDLESS : night;
}

export function dayNumber(date) {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function dailySeed(day) {
  return Math.imul(day ^ (day >>> 13), 0x5bd1e995) >>> 0;
}
