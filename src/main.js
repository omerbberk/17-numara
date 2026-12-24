import { createGame, TUNING } from './sim.js';
import { clampNight, ENDLESS, NIGHTS } from './nights.js';
import { createRoute } from './stops.js';
import { createArt } from './actors.js';
import { createScene } from './scene.js';
import { createAudio } from './audio.js';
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
let warmedFor = -1;
let round = 0;
let survived = 0;
let record = Math.max(0, Math.trunc(Number(readPreference('record'))) || 0);
let fresh = false;
let told = false;
const seen = new Set((readPreference('seen') ?? '').split(',').filter(Boolean));
let found = [];

function buildRound() {
  ({ stops: route, legs } = createRoute(seed, night, TUNING, round));
  warmedStops.clear();
  warmedFor = -1;
  game = createGame({ seed, startStop: round ? 1 : startStop, night, round });
}

function newRound() {
  seed = fixedSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  round = survived = 0;
  fresh = told = false;
  found = [];
  buildRound();
}

// Remembers who was met; the notebook and first-time hints read from here.
function discover(event) {
  const name = event.type === 'meet' || event.type === 'pry' ? event.art :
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
  }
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

function light() {
  if (playing && !paused) game.pressLight();
}

const ui = createUI(art, signal, {
  start, door, light,
  progress: () => ({ night, unlocked, seen, found, record, fresh, total: survived }),
  storyNext() {
    if (playing) return;
    if (game.view().night === NIGHTS.length) ui.result(game.view());
    else start();
  },
  night(value) {
    if (playing || value > unlocked) return;
    night = value;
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
  share(copy) {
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
  if (leg?.kind === 'pry') art.preload('cam-' + leg.art);
  if (leg?.kind === 'pry' || view.windowHunter === 'hortlak') art.preload('parmak');
  const nextStop = view.phase === 'road' ? view.leaving ? view.stopIndex + 1 : view.stopIndex : -1;
  if (nextStop >= 0 && nextStop !== warmedFor) {
    // Fetch the next stop while driving so no placeholder ever shows at the door.
    warmedFor = nextStop;
    art.preload('durak-' + (route[nextStop]?.kind ?? 'son'));
    for (const actor of route[nextStop]?.arrivals ?? []) {
      art.preload(actor.art);
      if (actor.kind === 'reversed') art.preload('ters-' + actor.art);
    }
  }
  if (view.phase === 'road' && view.stopIndex === route.length - 1) {
    for (const rider of view.board) if (rider?.kind === 'human') art.preload('arka-' + rider.art);
    if (night <= NIGHTS.length) art.preload(night === NIGHTS.length ? 'son-ayna' : 'ipucu-' + night);
  }
  for (const event of game.events) {
    if (discover(event)) event.fresh = true;
    ui.handle(event, view);
    audio.event(event, view);
  }
  game.events.length = 0;
  if (view.phase === 'result' && night === ENDLESS) {
    survived += view.cleared;
    if (view.passed) {
      // Dawn never comes: the next round starts right where this one ended.
      round++;
      buildRound();
      audio.reset();
      ui.begin(game.view());
      schedule();
      return;
    }
    fresh = survived > record;
    if (fresh) savePreference('record', String(record = survived));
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
      ui.story(night);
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
  if (!playing || event.code !== 'Space' && event.code !== 'KeyF') return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  if (event.type !== 'keydown' || event.repeat) return;
  if (event.code === 'Space') door();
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
