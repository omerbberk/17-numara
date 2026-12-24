import { createGame, TUNING } from './sim.js';
import { createStops } from './stops.js';
import { createArt } from './actors.js';
import { createScene } from './scene.js';
import { createAudio } from './audio.js';
import { createUI, readPreference } from './ui.js';
import './style.css';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const fixedSeed = seedParam !== null && /^-?\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : null;
const startStop = Math.min(5, Math.max(1, Math.trunc(Number(params.get('stop'))) || 1));
const controller = new AbortController();
const { signal } = controller;
const art = createArt();
const audio = createAudio(readPreference('muted') === 'true');
const canvas = document.querySelector('#view');
const mirrorFrame = document.querySelector('#mirror-frame');
let scene;
let game;
let route;
let seed;
let raf = null;
let previous = null;
let playing = false;
let activated = false;
let speed = 1;

function newRound() {
  seed = fixedSeed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  route = createStops(seed, TUNING);
  game = createGame({ seed, startStop });
}
newRound();

function unlock() {
  activated = true;
  audio.start();
}

function start() {
  if (!scene) return;
  if (game.view().phase === 'result') newRound();
  audio.reset();
  unlock();
  scene.reset();
  playing = true;
  previous = null;
  ui.begin(game.view());
  scene.resize();
  schedule();
}

function door() {
  if (playing) game.pressDoor();
}

const ui = createUI(art, signal, {
  start, door,
  seat(index) { if (playing) game.tapSeat(index); },
  sound(muted) {
    unlock();
    audio.setMuted(muted);
  },
  stopKind(index) { return route[index]?.kind; },
  share(copy) {
    const url = new URL(location.pathname, location.href);
    url.searchParams.set('seed', seed);
    if (startStop !== 1) url.searchParams.set('stop', startStop);
    const { humansHome, humansPossible } = game.view();
    return { title: copy.game, text: copy.tally(humansHome, humansPossible), url: url.href };
  }
});

function schedule() {
  if (raf === null && playing && !document.hidden) {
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
  if (document.hidden) return;
  const dt = previous === null ? 0 : (now - previous) / 1000 * speed;
  previous = now;
  game.step(dt);
  const view = game.view();
  for (const event of game.events) {
    ui.handle(event, view);
    audio.event(event);
  }
  game.events.length = 0;
  ui.update(view);
  audio.update(view, true);
  scene.render(view, dt);
  if (view.phase === 'result') {
    playing = false;
    previous = null;
  }
  schedule();
}

function visibility() {
  if (document.hidden) {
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
  if (!playing && game.view().phase === 'result') scene.render(game.view(), 0);
}

try {
  scene = createScene(canvas, mirrorFrame, art);
} catch {
  scene = null;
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
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || !playing || event.repeat || event.defaultPrevented ||
      (event.target instanceof HTMLButtonElement && event.target.id !== 'door')) return;
    event.preventDefault();
    door();
  }, { signal });
  window.addEventListener('resize', resize, { signal });
  document.addEventListener('visibilitychange', visibility, { signal });
  window.addEventListener('pagehide', event => {
    cancel();
    if (event.persisted) {
      audio.pause();
    } else {
      controller.abort();
      audio.dispose();
      scene.dispose();
      art.clear();
    }
  }, { signal });
  window.addEventListener('pageshow', visibility, { signal });
} else {
  ui.error('noGl');
}

if (params.get('test') === '1') {
  window.__game = Object.freeze({
    state: () => game.state(),
    seatPoint: index => ui.seatPoint(index),
    setSpeed(value) {
      if (Number.isFinite(value) && value > 0) speed = Math.min(value, 100);
    }
  });
}
