// Which drawing belongs to which clue, in the order of the nights.
export const CLUES = Object.freeze(['ipucu-1', 'ipucu-2', 'ipucu-kaset', 'ipucu-3', 'ipucu-iz', 'ipucu-nazar', 'ipucu-para',
  'ipucu-4', 'ipucu-levha', 'ipucu-cizgi', 'ipucu-5', 'ipucu-6', 'ipucu-hurda', 'son-ayna']);
export const SECRET = 'son-sabah';
// The night that has to be finished before an item turns up in the glovebox.
export const FOUND_AFTER = Object.freeze({ fener: 1, kaset: 3, nazar: 6 });

// Every rider tells a story in four parts, one after the first, second, fourth and sixth time they get home.
export const HOME_AT = Object.freeze([1, 2, 4, 6]);
export const partsTold = trips => HOME_AT.filter(count => trips >= count).length;

export function readTrips(text) {
  return Object.fromEntries((text ?? '').split(',').map(entry => entry.split(':'))
    .filter(([name, count]) => name && Number(count) > 0).map(([name, count]) => [name, Math.trunc(Number(count))]));
}

export const writeTrips = trips => Object.entries(trips).map(([name, count]) => name + ':' + count).join(',');
