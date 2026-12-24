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
    margin: 1.42, chase: 1, blinkEvery: 1.84, flashes: 3, pry: 1, pryLength: 2.6, ahead: 3, aheadLength: 2.9, lesson: 'ahead'
  },
  // The lamp dies, and a copy of somebody aboard gets on.
  {
    stops: ['takip', 'cift:copy', 'kapis', 'sahte', 'telas', 'tuzak', 'sahte', 'zil|inen', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.32, chase: 1.05, blinkEvery: 1.83, flashes: 4, pry: 1, pryLength: 2.5, lamp: 2, lampLimit: 3.2,
    ahead: 1, aheadLength: 2.7, lesson: 'lamp'
  },
  // The engine stalls.
  {
    stops: ['kapis', 'cift', 'sahte', 'zil', 'takip', 'cifte', 'telas', 'bekle|tuzak', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.23, chase: 1.1, blinkEvery: 1.74, flashes: 4, pry: 1, pryLength: 2.4, lamp: 1, lampLimit: 3,
    ahead: 1, aheadLength: 2.6, stall: 2, stallLimit: 7.5, sweep: 1.5, lesson: 'stall'
  },
  // Somebody else is on the radio.
  {
    stops: ['kapis', 'cift', 'sahte', 'tuzak', 'aktarma', 'sahte', 'zil|telas', 'cifte', 'bekle|tuzak', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.15, chase: 1.17, blinkEvery: 1.68, flashes: 4, pry: 2, pryLength: 2.25, lamp: 1, lampLimit: 2.8,
    ahead: 1, aheadLength: 2.45, stall: 1, stallLimit: 7, sweep: 1.4, lies: 3
  },
  {
    stops: ['kapis', 'cift', 'tuzak', 'cifte', 'telas', 'sahte', 'kapis', 'zil|inen', 'bekle|tuzak', 'sahte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.05, chase: 1.25, blinkEvery: 1.6, flashes: 5, pry: 2, pryLength: 2, lamp: 2, lampLimit: 2.5,
    ahead: 2, aheadLength: 2.3, stall: 1, stallLimit: 6.5, sweep: 1.3, lies: 4, snow: true
  }
].map(rules => Object.freeze({ pry: 0, lamp: 0, ahead: 0, stall: 0, lies: 0, snow: false, ...rules })));

// The night after the last one never ends: it is a chain of ever harder rounds.
export const ENDLESS = NIGHTS.length + 1;
// One route a day, the same for everybody. It starts gently and never ends either.
export const DAILY = NIGHTS.length + 2;
const dailyNights = [3, 5, 7, 9];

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
    stall: Math.min(1, round), stallLimit: Math.max(5.5, 7.5 - round * 0.25), sweep: Math.max(1.05, 1.5 - round * 0.06),
    lies: Math.min(3, 1 + round), snow: round % 2 === 1
  };
}

export function clampNight(night) {
  return Math.min(ENDLESS, Math.max(1, Math.trunc(Number(night)) || 1));
}

export function nightRules(night, round = 0) {
  if (night === DAILY) {
    return round < dailyNights.length ? NIGHTS[dailyNights[round] - 1] : endlessRules(round - dailyNights.length + 2);
  }
  return clampNight(night) === ENDLESS ? endlessRules(round) : NIGHTS[clampNight(night) - 1];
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
