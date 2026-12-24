// Every night adds one rule, one more stop and a little less time to react.
// Stop types are described in stops.js; "a|b" picks one of the two per run.
export const NIGHTS = Object.freeze([
  {
    stops: ['tek', 'takip', 'cift:absent', 'grup'], fakes: ['absent'],
    margin: 2.4, blinkEvery: 2.2, flashes: 0, pry: 0, lamp: 0
  },
  {
    stops: ['tek', 'kapis', 'cift:reversed', 'bekle|tuzak', 'grup'], fakes: ['reversed'],
    margin: 2.1, chase: 0.5, blinkEvery: 2.2, flashes: 3, pry: 0, lamp: 0
  },
  {
    stops: ['tek', 'cift', 'kapis', 'sahte', 'bekle|tuzak', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.85, chase: 0.75, blinkEvery: 2.1, flashes: 3, pry: 2, pryLength: 3.2, lamp: 0, lesson: 'pry'
  },
  {
    stops: ['tek', 'takip', 'sahte', 'kapis', 'tuzak', 'bekle|tuzak', 'kos'], fakes: ['absent', 'reversed'],
    margin: 1.6, chase: 0.95, blinkEvery: 2, flashes: 3, pry: 1, pryLength: 2.9, lamp: 2, lampLimit: 3.4, lesson: 'lamp'
  },
  {
    stops: ['takip', 'cift:copy', 'kapis', 'sahte', 'bekle|tuzak', 'sahte', 'tuzak', 'sikisik'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.4, chase: 1.05, blinkEvery: 1.9, flashes: 3, pry: 2, pryLength: 2.6, lamp: 1, lampLimit: 3.1
  },
  {
    stops: ['kapis', 'cift', 'sahte', 'tuzak', 'takip', 'sahte', 'bekle|tuzak', 'cifte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.2, chase: 1.15, blinkEvery: 1.75, flashes: 3, pry: 2, pryLength: 2.3, lamp: 2, lampLimit: 2.8
  },
  {
    stops: ['kapis', 'cift', 'tuzak', 'cifte', 'kapis', 'sahte', 'bekle|tuzak', 'tuzak', 'sahte', 'kiyamet'],
    fakes: ['copy', 'absent', 'reversed'],
    margin: 1.05, chase: 1.25, blinkEvery: 1.6, flashes: 3, pry: 3, pryLength: 2, lamp: 3, lampLimit: 2.5
  }
]);

export function clampNight(night) {
  return Math.min(NIGHTS.length, Math.max(1, Math.trunc(Number(night)) || 1));
}

export function nightRules(night) {
  return NIGHTS[clampNight(night) - 1];
}
