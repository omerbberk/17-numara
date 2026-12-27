// Short pulses for phones that can vibrate; everywhere else this does nothing.
const patterns = {
  pry: [60, 50, 60, 50, 90, 50, 140], slam: 70, window: 90, bell: [18, 60, 18], eject: 45, blink: 14,
  ahead: [30, 40, 60], horn: 120, stopFor: [160], knock: [35, 70, 35], crank: 30, started: [40, 30, 90],
  stall: [120, 60, 40], ward: [20, 30, 20, 30, 160], reveal: 620, overtake: [40, 60, 40], lampOut: 35,
  fare: [20, 40, 20], walkout: 90, fooled: [50, 40, 50, 40, 120], fork: [30, 60, 30], ask: [50, 90, 50], edge: [80, 40, 80, 40, 80, 40, 200],
  tailNear: [40, 30, 40, 30, 40], note: [12, 90, 12, 90, 12]
};

export function createHaptics(reduced) {
  return event => {
    const pattern = patterns[event.type];
    if (pattern && !reduced.matches) navigator.vibrate?.(pattern);
  };
}
