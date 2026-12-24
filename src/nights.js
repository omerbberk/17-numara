// Every night adds one rule, one more stop and a little less time to react.
// Stop types are described in stops.js; "a|b" picks one of the two per run.
export const NIGHTS = Object.freeze([
  {
    stops: ['tek', 'takip', 'cift:absent', 'grup'], fakes: ['absent'],
    margin: 2.4, blinkEvery: 2.2, flashes: 0, pry: 0, lamp: 0
  },
  {
    stops: ['tek', 'kapis', 'cift:reversed', 'bekle|tuzak', 'grup'], fakes: ['reversed'],
    margin: 2, chase: 0.6, blinkEvery: 2.1, flashes: 3, pry: 0, lamp: 0
  },
  {
    stops: ['tek', 'cift', 'kapis', 'sahte', 'bekle|tuzak', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.65, chase: 0.85, blinkEvery: 1.95, flashes: 3, pry: 2, pryLength: 2.9, lamp: 0, lesson: 'pry'
  },
  {
    stops: ['tek', 'takip', 'sahte', 'kapis', 'tuzak', 'bekle|tuzak', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.45, chase: 1, blinkEvery: 1.82, flashes: 3, pry: 2, pryLength: 2.6, lamp: 2, lampLimit: 3.2, lesson: 'lamp'
  },
  {
    stops: ['takip', 'cift:copy', 'kapis', 'sahte', 'bekle|tuzak', 'sahte', 'tuzak', 'sikisik'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.3, chase: 1.08, blinkEvery: 1.8, flashes: 3, pry: 2, pryLength: 2.45, lamp: 1, lampLimit: 3
  },
  {
    stops: ['kapis', 'cift', 'sahte', 'tuzak', 'takip', 'sahte', 'bekle|tuzak', 'cifte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.17, chase: 1.15, blinkEvery: 1.73, flashes: 3, pry: 2, pryLength: 2.3, lamp: 2, lampLimit: 2.8, lies: 3
  },
  {
    stops: ['kapis', 'cift', 'tuzak', 'cifte', 'kapis', 'sahte', 'bekle|tuzak', 'tuzak', 'sahte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.05, chase: 1.25, blinkEvery: 1.6, flashes: 3, pry: 3, pryLength: 2, lamp: 3, lampLimit: 2.5, lies: 4
  }
]);

// The night after the last one never ends: it is a chain of ever harder rounds.
export const ENDLESS = NIGHTS.length + 1;

function endlessRules(round) {
  return {
    stops: ['tek|takip', 'cift|sahte', 'kapis', 'bekle|tuzak', 'cifte|sahte', 'grup|kos|kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: Math.max(0.9, 1.6 - round * 0.12), chase: Math.min(1.3, 0.95 + round * 0.06),
    blinkEvery: Math.max(1.5, 2 - round * 0.08), flashes: 3,
    pry: Math.min(3, 1 + round), pryLength: Math.max(1.8, 2.9 - round * 0.2),
    lamp: Math.min(2, 1 + round), lampLimit: Math.max(2.2, 3.4 - round * 0.2),
    lies: Math.min(3, 1 + round)
  };
}

export function clampNight(night) {
  return Math.min(ENDLESS, Math.max(1, Math.trunc(Number(night)) || 1));
}

export function nightRules(night, round = 0) {
  return clampNight(night) === ENDLESS ? endlessRules(round) : NIGHTS[clampNight(night) - 1];
}
