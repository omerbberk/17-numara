import { createGame, ITEMS } from './sim.js';
import { clampNight, DAILY, dailySeed, dayNumber, ENDLESS, isEndless, isWinter, NIGHTS } from './nights.js';
import { createArt } from './actors.js';
import { createScene } from './scene.js';
import { createAudio } from './audio.js';
import { createHaptics } from './haptics.js';
import { drawCard } from './card.js';
import { CLUES, FOUND_AFTER, partsTold, readTrips, SECRET, writeTrips } from './story.js';
import { createUI, readPreference, savePreference } from './ui.js';
import './style.css';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const fixedSeed = seedParam !== null && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : null;
const startStop = Math.max(1, Math.trunc(Number(params.get('stop'))) || 1);
let unlocked = clampNight(readPreference('night'));
let night = params.has('night') ? clampNight(params.get('night')) : unlocked;
unlocked = Math.max(unlocked, night);
const controller = new AbortController();
const { signal } = controller;
const art = createArt();
const audio = createAudio(readPreference('muted') === 'true');
const haptics = createHaptics(matchMedia('(prefers-reduced-motion: reduce)'));
const canvas = document.querySelector('#view');
const mirrorFrame = document.querySelector('#mirror-frame');
let scene;
let game;
let route;
let legs;
let seed;
let raf = null;
let previous = null;
let playing = false;
let activated = false;
let speed = 1;
let paused = false;
let quietUntil = 0;
const warmedStops = new Set();
let warmedFor = '';
let round = 0;
let survived = 0;
let record = Math.max(0, Math.trunc(Number(readPreference('record'))) || 0);
let fresh = false;
let told = false;
const seen = new Set((readPreference('seen') ?? '').split(',').filter(Boolean));
let found = [];
const nightSet = key => new Set((readPreference(key) ?? '').split(',').map(Number).filter(number => number >= 1 && number <= NIGHTS.length));
// Nights finished without losing anybody; all of them together open the other ending.
const clean = nightSet('clean');
// Nights finished without the radio and the hints.
const quiet = nightSet('quiet');
let silent = readPreference('silent') === 'true' && unlocked >= ENDLESS;
// How often each rider has made it home.
const trips = readTrips(readPreference('home'));
let item = readPreference('item');
if (!ITEMS.includes(item) || unlocked <= FOUND_AFTER[item]) item = null;
let spent = false;
let day = dayNumber(new Date());

function today() {
  const [date, best, tries] = (readPreference('daily') ?? '').split(':').map(Number);
  return date === day ? { best: best || 0, tries: tries || 0 } : { best: 0, tries: 0 };
}

const spotless = () => NIGHTS.every((_, index) => index + 1 === NIGHTS.length || clean.has(index + 1));

function buildRound() {
  warmedStops.clear();
  warmedFor = '';
  game = createGame({
    seed, startStop: isEndless(night) ? 1 : startStop, night, round, spent, before: survived, silent: silent && night !== DAILY, winter: night === DAILY && isWinter(day),
    item: night === DAILY ? null : item, reunion: night === NIGHTS.length && startStop === 1 && spotless()
  });
  // The game adds a stop to its own route whenever the long way is taken.
  ({ route, legs } = game);
}

function newRound() {
  day = dayNumber(new Date());
  seed = night === DAILY ? dailySeed(day) : fixedSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  round = survived = 0;
  fresh = told = spent = false;
  found = [];
  buildRound();
}

// Remembers who was met; the notebook and first-time hints read from here.
function discover(event) {
  const name = ['meet', 'pry', 'ask'].includes(event.type) ? event.art : event.type === 'tail' ? '17' :
    event.type === 'caught' ? event.culprit : event.type === 'eject' && event.kind !== 'human' ? event.kind : null;
  if (!name || seen.has(name)) return false;
  seen.add(name);
  found.push(name);
  savePreference('seen', [...seen].join(','));
  return true;
}
newRound();

function unlock() {
  activated = true;
  if (!paused) audio.start();
}

function start() {
  if (!scene) return;
  const last = game.view();
  if (last.phase === 'result') {
    if (last.passed && last.night < NIGHTS.length && !told) {
      told = true;
      unlock();
      audio.story(false);
      ui.story(last.night);
      return;
    }
    if (last.passed) night = clampNight(last.night + 1);
    newRound();
  } else if (night === DAILY && day !== dayNumber(new Date())) newRound();
  audio.reset();
  unlock();
  scene.reset();
  playing = true;
  previous = null;
  ui.begin(game.view());
  art.preload('el-izi');
  scene.resize();
  schedule();
}

function door() {
  if (playing && !paused) game.pressDoor();
}

// Whoever got home tells a little more the next time the notebook is opened.
function welcome(names) {
  for (const name of names) {
    const told = partsTold(trips[name] ?? 0);
    trips[name] = (trips[name] ?? 0) + 1;
    if (partsTold(trips[name]) > told && !found.includes(name)) found.push(name);
  }
  if (names.length) savePreference('home', writeTrips(trips));
}

function pay(index) {
  if (playing && !paused) game.pay(index);
}

function light() {
  if (playing && !paused) game.pressLight();
}

const ui = createUI(art, signal, {
  start, door, light, pay,
  progress: () => ({
    night, unlocked, seen, found, record, fresh, clean, quiet, silent, trips, item, total: survived, today: today(), day, winter: isWinter(day), secret: readPreference('secret') === 'true'
  }),
  storyNext() {
    if (playing) return;
    if (game.view().night === NIGHTS.length) ui.result(game.view());
    else start();
  },
  night(value) {
    if (playing || (value === DAILY ? unlocked < 2 : value > unlocked)) return;
    night = value;
    newRound();
  },
  silent() {
    if (playing || unlocked < ENDLESS || night === DAILY) return;
    silent = !silent;
    savePreference('silent', String(silent));
    newRound();
  },
  item(name) {
    if (playing || unlocked <= FOUND_AFTER[name]) return;
    item = item === name ? null : name;
    savePreference('item', item ?? '');
    newRound();
  },
  home() {
    if (playing) return;
    if (game.view().phase === 'result' && game.view().passed) night = clampNight(night + 1);
    newRound();
    ui.home();
  },
  seat(index) { if (playing && !paused) game.tapSeat(index); },
  sound(muted) {
    unlock();
    audio.setMuted(muted);
  },
  stopKind(index) { return route[index]?.kind; },
  async share(copy, locale) {
    if (isEndless(night)) {
      const daily = night === DAILY;
      const date = new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
      const { tries } = today();
      const blob = await drawCard({
        cover: art.imageSource('kapak'), game: copy.game, mode: daily ? copy.dailyName(day, isWinter(day)) + ' · ' + date : copy.endless,
        score: copy.cardStops(survived), note: daily ? copy.cardTry(tries) : copy.record(record), stops: survived
      }).catch(() => null);
      const text = daily ? copy.dailyShare(date, survived, tries) : copy.endlessShare(survived);
      const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
      if (blob) return { blob, text, url: local ? '' : location.origin + location.pathname };
    }
    const url = new URL(location.pathname, location.href);
    url.searchParams.set('seed', seed);
    if (night !== 1) url.searchParams.set('night', night);
    if (startStop !== 1) url.searchParams.set('stop', startStop);
    const { humansHome, humansPossible } = game.view();
    return { title: copy.game, text: copy.tally(humansHome, humansPossible), url: url.href };
  }
});

function schedule() {
  if (raf === null && playing && !paused && !document.hidden) {
    raf = requestAnimationFrame(frame);
  }
}

function cancel() {
  if (raf !== null) cancelAnimationFrame(raf);
  raf = null;
  previous = null;
}

function frame(now) {
  raf = null;
  if (document.hidden || paused) return;
  const dt = previous === null ? 0 : (now - previous) / 1000 * speed;
  previous = now;
  game.step(dt);
  const view = game.view();
  if (['approach', 'opening', 'open'].includes(view.phase) && !warmedStops.has(view.stopIndex)) {
    warmedStops.add(view.stopIndex);
    const hunter = route[view.stopIndex]?.arrivals.find(actor => actor.kind === 'hunter');
    if (hunter) art.preload('cam-' + hunter.art);
  }
  const leg = view.phase === 'road' && view.leaving ? legs[view.stopIndex + 1] : null;
  if (leg?.kind === 'pry' || leg?.kind === 'stall') art.preload('cam-' + leg.art);
  if (leg?.kind === 'ask') art.preload(leg.art);
  if (leg?.kind === 'fork') art.preload('levha-yol');
  if (leg?.kind === 'tail') art.preload('on-17');
  if (leg?.kind === 'ahead') art.preload((leg.who === 'reversed' ? 'arka-' : '') + leg.art);
  if (leg?.kind === 'pry' || view.windowHunter === 'hortlak') art.preload('parmak');
  const nextStop = view.phase === 'road' ? view.leaving ? view.stopIndex + 1 : view.stopIndex : -1;
  const nextUp = nextStop + '/' + route.length;
  if (nextStop >= 0 && nextUp !== warmedFor) {
    // Fetch the next stop while driving so no placeholder ever shows at the door.
    warmedFor = nextUp;
    art.preload('durak-' + (route[nextStop]?.kind ?? 'son'));
    for (const actor of route[nextStop]?.arrivals ?? []) {
      art.preload(actor.art);
      if (actor.kind === 'reversed') art.preload('ters-' + actor.art);
    }
  }
  // Whoever gets off walks away, so the drawing from behind has to be here in time.
  if (nextStop > 0 && route[nextStop]?.bell) {
    for (const rider of view.board) if (rider?.kind === 'human') art.preload('arka-' + rider.art);
  }
  if (view.phase === 'road' && view.stopIndex === route.length - 1) {
    for (const rider of view.board) if (rider?.kind === 'human') art.preload('arka-' + rider.art);
    if (night <= NIGHTS.length) art.preload(CLUES[night - 1]);
    if (night === NIGHTS.length && view.complete && spotless()) {
      art.preload(SECRET);
      art.preload('arka-bekci');
    }
  }
  for (const event of game.events) {
    if (discover(event)) event.fresh = true;
    ui.handle(event, view);
    audio.event(event, view);
    haptics(event);
  }
  game.events.length = 0;
  if (view.phase === 'result') welcome(view.delivered);
  if (view.phase === 'result' && isEndless(night)) {
    survived += view.cleared;
    if (view.passed) {
      // Dawn never comes: the next round starts right where this one ended.
      round++;
      spent = item === 'nazar' && !view.ward;
      buildRound();
      audio.reset();
      ui.begin(game.view());
      schedule();
      return;
    }
    if (night === DAILY) {
      const { best, tries } = today();
      savePreference('daily', [day, Math.max(best, survived), tries + 1].join(':'));
    } else {
      fresh = survived > record;
      if (fresh) savePreference('record', String(record = survived));
    }
  }
  const secret = view.phase === 'result' && night === NIGHTS.length && view.passed && view.complete && startStop === 1 && spotless();
  if (view.phase === 'result' && night <= NIGHTS.length && view.passed && view.complete && startStop === 1) {
    clean.add(night);
    savePreference('clean', [...clean].join(','));
    if (secret) savePreference('secret', 'true');
  }
  if (view.phase === 'result' && night <= NIGHTS.length && view.passed && view.silent && startStop === 1) {
    quiet.add(night);
    savePreference('quiet', [...quiet].join(','));
  }
  ui.update(view);
  audio.update(view, true);
  scene.render(view, dt);
  if (view.phase === 'result') {
    if (view.passed && night === unlocked && night <= NIGHTS.length) {
      unlocked = night + 1;
      savePreference('night', String(unlocked));
    }
    playing = false;
    previous = null;
    quietUntil = performance.now() + 1100;
    if (view.passed && night === NIGHTS.length) {
      audio.story(true);
      ui.story(night, secret);
    }
  }
  schedule();
}

function visibility() {
  if (document.hidden || paused) {
    cancel();
    audio.pause();
  } else {
    if (activated) audio.start();
    schedule();
  }
}

function resize() {
  if (!scene) return;
  scene.resize();
  if (paused || !playing && game.view().phase === 'result') scene.render(game.view(), 0);
}

try {
  scene = createScene(canvas, mirrorFrame, art);
} catch {
  scene = null;
}

function onKey(event) {
  // A door press that comes too late must not skip the result screen.
  if (!playing && event.code === 'Space' && performance.now() < quietUntil) event.preventDefault();
  const choice = /^(?:Digit|Numpad)([123])$/.exec(event.code);
  if (!playing || event.code !== 'Space' && event.code !== 'KeyF' && !choice) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  if (event.type !== 'keydown' || event.repeat) return;
  if (event.code === 'Space') door();
  else if (choice) pay(choice[1] - 1);
  else light();
}

function pageHide(event) {
  cancel();
  if (event.persisted) {
    audio.pause();
    return;
  }
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('keyup', onKey, true);
  window.removeEventListener('resize', resize);
  document.removeEventListener('visibilitychange', visibility);
  window.removeEventListener('pagehide', pageHide);
  window.removeEventListener('pageshow', visibility);
  controller.abort();
  audio.dispose();
  scene.dispose();
  art.clear();
}

if (scene) {
  ui.setSeats(scene.seatPoints);
  scene.setWords(ui.words);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    playing = false;
    cancel();
    audio.pause();
    ui.error('lostGl');
  }, { signal });
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pagehide', pageHide);
  window.addEventListener('pageshow', visibility);
} else {
  ui.error('noGl');
}

if (params.get('test') === '1') {
  window.__game = Object.freeze({
    state: () => ({ ...game.state(), survived, rows: scene?.headRows(game.view()) ?? [] }),
    pause() {
      paused = true;
      visibility();
    },
    resume() {
      paused = false;
      visibility();
    },
    seatPoint: index => ui.seatPoint(index),
    setSpeed(value) {
      if (Number.isFinite(value) && value > 0) speed = Math.min(value, 100);
    }
  });
}
