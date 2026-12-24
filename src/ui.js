import { strings } from './strings.js';
import { HUNTERS } from './stops.js';
import { NIGHTS } from './nights.js';
import { TUNING } from './sim.js';

export function readPreference(key) {
  try {
    return localStorage.getItem('son-dolmus-' + key);
  } catch {
    return null;
  }
}

export function savePreference(key, value) {
  try {
    localStorage.setItem('son-dolmus-' + key, value);
  } catch {
    // The game still works when storage is disabled.
  }
}

export function createUI(art, signal, actions) {
  const byId = id => document.getElementById(id);
  const game = byId('game');
  const intro = byId('intro');
  const dashboard = byId('dashboard');
  const mirror = byId('mirror');
  const mirrorFrame = byId('mirror-frame');
  const routeNumber = byId('route-number');
  const stopName = byId('stop-name');
  const count = byId('count');
  const door = byId('door');
  const status = byId('door-status');
  const light = byId('light');
  const lightStatus = byId('light-status');
  const nightCard = byId('night-card');
  const nights = byId('nights');
  const hand = byId('hand');
  const strike = byId('strike');
  const face = byId('face');
  const caption = byId('caption');
  const result = byId('result');
  const resultFace = byId('result-face');
  const lossList = byId('loss-list');
  const share = byId('share');
  const shareUrl = byId('share-url');
  const sound = byId('sound');
  const language = byId('language');
  const error = byId('error');
  let locale = readPreference('language') ?? (navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en');
  let copy = strings[locale] ?? strings.en;
  let muted = readPreference('muted') === 'true';
  let screen = 'intro';
  let lastView;
  let lastRoute;
  let captionKey;
  let captionUntil = 0;
  let followUp = 0;
  const mirrorHints = ['hand', 'factory', 'coast', 'copy', 'human', 'visitor'];
  // Hints fade out once a rule is a couple of nights old.
  const hintsUntil = { grave: 2, bridge: 3, factory: 3, coast: 3, overtake: 3, pry: 4, lamp: 5, copy: 6 };
  let failure;
  let resultKey;
  let seatButtons = [];
  let seatPoints = [];

  const nightButtons = NIGHTS.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(index + 1);
    button.addEventListener('click', () => {
      actions.night(index + 1);
      refreshNights();
    }, { signal });
    nights.append(button);
    return button;
  });

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function refreshLocale() {
    document.documentElement.lang = locale;
    document.title = copy.game;
    const text = {
      title: copy.game, 'intro-line': copy.intro, warning: copy.warning,
      start: copy.start, home: copy.home, 'light-label': copy.light, sign: copy.sign, 'counter-label': copy.count,
      'door-label': copy.door, 'loss-label': copy.losses, share: copy.share
    };
    for (const [id, value] of Object.entries(text)) setText(byId(id), value);
    setText(language, locale === 'tr' ? 'EN' : 'TR');
    language.setAttribute('aria-label', locale === 'tr' ? 'English' : 'Türkçe');
    mirror.setAttribute('aria-label', copy.mirrorLabel);
    nights.setAttribute('aria-label', copy.nights);
    refreshNights();
    seatButtons.forEach((button, index) => button.setAttribute('aria-label', copy.seat + ' ' + (index + 1)));
    shareUrl.setAttribute('aria-label', copy.shareLink);
    syncSound();
    lastRoute = null;
    resultKey = null;
    if (lastView) update(lastView);
    if (failure) setText(byId('error-message'), copy[failure]);
  }

  function refreshNights() {
    const { night, unlocked } = actions.progress();
    nightButtons.forEach((button, index) => {
      const number = index + 1;
      button.disabled = number > unlocked;
      button.setAttribute('aria-pressed', String(number === night));
      button.setAttribute('aria-label', copy.night(number) + (number > unlocked ? ', ' + copy.locked : ''));
    });
    setText(byId('rule-door'), copy.nightRules[night - 1]);
  }

  function syncSound() {
    sound.setAttribute('aria-pressed', String(!muted));
    sound.setAttribute('aria-label', muted ? copy.soundOff : copy.soundOn);
    sound.title = muted ? copy.soundOff : copy.soundOn;
  }

  function setScreen(next) {
    if (screen === next) return;
    screen = next;
    game.dataset.screen = next;
    intro.hidden = next !== 'intro';
    mirror.hidden = next !== 'play';
    dashboard.hidden = next !== 'play';
    if (next !== 'play') nightCard.hidden = true;
    strike.hidden = next !== 'strike';
    result.hidden = next !== 'result';
    error.hidden = next !== 'error';
    if (next === 'result') byId('retry').focus({ preventScroll: true, focusVisible: false });
  }

  function showResult(view) {
    const key = locale + view.ending;
    if (resultKey === key) return;
    resultKey = key;
    resultFace.hidden = !view.face;
    if (view.face) resultFace.src = art.imageSource(view.face);
    const last = view.night === NIGHTS.length;
    setText(byId('retry'), view.passed ? last ? copy.again : copy.next : copy.retry);
    setText(byId('end-title'), copy[view.ending === 'home' ?
      !view.humansHome ? 'emptyEnd' : !view.passed ? 'fewEnd' : last ? 'lastEnd' : 'homeEnd' :
      view.ending === 'door' ? 'doorEnd' : 'mirrorEnd']);
    setText(byId('tally'), copy.tally(view.humansHome, view.humansPossible) +
      (view.ending === 'home' && !view.passed ? ' ' + copy.fewLine : ''));
    const entries = view.losses.flatMap((number, index) => {
      const item = document.createElement('li');
      item.textContent = copy.lost(copy[actions.stopKind(index)], number);
      return [item];
    });
    lossList.replaceChildren(...entries);
    byId('losses').hidden = entries.length === 0;
  }

  function update(view) {
    lastView = view;
    if (screen === 'intro' || screen === 'error') return;
    if (view.phase === 'strike') {
      if (screen !== 'strike') face.src = art.imageSource(view.face);
      setScreen('strike');
      face.hidden = view.seconds < TUNING.strikeDark;
      const zoom = Math.max(0, Math.min(1, (view.seconds - TUNING.strikeDark) / TUNING.strikeLength));
      face.style.setProperty('--face-zoom', String(1 + zoom * 0.24));
    } else if (view.phase === 'result') {
      setScreen('result');
      showResult(view);
    }
    const routeKey = locale + view.stopIndex;
    if (lastRoute !== routeKey) {
      lastRoute = routeKey;
      setText(routeNumber, view.stopKind === 'son' ? copy.dawn : copy.stop + ' ' + (view.stopIndex + 1) + '/' + view.stopCount);
      setText(stopName, copy[view.stopKind]);
    }
    setText(count, String(view.count).padStart(2, '0'));
    setText(status, view.braking ? copy.braking : !view.canClose ? copy[view.phase] ?? '' : view.pry >= 0 ? copy.pull :
      view.coming ? copy.coming : view.calm ? copy.nobody : copy.doorHelp);
    door.disabled = !view.canClose;
    door.toggleAttribute('data-alarm', view.pry >= 0);
    light.hidden = view.maxFlashes === 0;
    light.disabled = !view.canLight;
    light.toggleAttribute('data-alarm', view.lampOut);
    light.toggleAttribute('data-lit', view.flash > 0);
    setText(lightStatus, view.lampOut ? copy.lightCabin : view.canLight ? copy.lightCreature : copy.flashes(view.flashes));
    nightCard.hidden = view.time > 3.7;
    door.toggleAttribute('data-waiting', view.coming || view.calm);
    door.toggleAttribute('data-pressed', view.phase === 'closing' && view.seconds < 0.16);
    if (followUp && view.time >= followUp) {
      followUp = 0;
      if (view.board.some(rider => rider?.kind === 'absent')) showCaption('factory', view);
    }
    const captionActive = Boolean(captionKey && view.time < captionUntil);
    caption.hidden = !captionActive;
    if (captionActive) setText(caption, copy[captionKey]);
    mirror.toggleAttribute('data-alert', captionActive && ['factory', 'coast', 'copy', 'visitor'].includes(captionKey));
    const handVisible = view.hand >= 0 && screen === 'play';
    if (handVisible && hand.hidden) hand.src = art.imageSource('el-para');
    hand.hidden = !handVisible;
    if (handVisible) {
      const entrance = Math.min(1, view.hand / 0.145);
      const exit = Math.max(0, (view.hand - TUNING.handLength + 0.33) / 0.33);
      hand.style.translate = `${(1 - entrance + exit) * 78}% ${(1 - entrance + exit) * 21}%`;
      hand.style.opacity = String(1 - exit);
    }
  }

  function showCaption(key, view) {
    if (view.night > (hintsUntil[key] ?? Infinity)) return;
    captionKey = key;
    captionUntil = view.time + (key === 'first' ? TUNING.garageGrace : TUNING.captionLength);
    // Hints about the seats sit right under the mirror, where the answer is.
    const area = caption.parentElement;
    area.toggleAttribute('data-mirror', mirrorHints.includes(key));
    area.style.setProperty('--mirror-bottom', mirror.getBoundingClientRect().bottom + 'px');
  }

  function handle(event, view) {
    let key;
    if (event.type === 'open') {
      if (view.night === 1 && event.stopIndex === 0) key = 'first';
      if (event.stopType === 'takip') key = 'grave';
      if (event.stopType === 'bekle' || event.stopType === 'tuzak') key = 'bridge';
    }
    if (event.type === 'board' && event.kind === 'human' && view.night === 1 && view.stopIndex === 0) key = 'firstBoarded';
    if (event.type === 'left') key = 'left';
    if (event.type === 'overtake') key = 'overtake';
    if (event.type === 'pry') key = 'pry';
    if (event.type === 'lampOut') key = 'lamp';
    if (event.type === 'visitor') key = 'visitor';
    if (event.type === 'hand') key = 'hand';
    if (event.type === 'eject' && event.kind === 'human') key = 'human';
    if (event.type === 'blink' && !view.lampOut) {
      const front = view.board.slice(0, 3);
      if (view.board.some(rider => rider?.kind === 'reversed')) key = 'coast';
      if (view.board.some(rider => rider?.kind === 'copy')) key = 'copy';
      if (front.some(rider => rider?.kind === 'absent')) key = 'factory';
    }
    if (event.type === 'hand') followUp = view.time + 0.9;
    if (key) showCaption(key, view);
  }

  function on(element, name, listener) {
    element.addEventListener(name, listener, { signal });
  }

  byId('cover').src = art.imageSource('kapak');
  let preloadedFaces;
  function warmFaces() {
    if (preloadedFaces) return;
    preloadedFaces = [...HUNTERS, 'yok'].map(name => {
      const asset = new Image();
      asset.src = art.imageSource('yuz-' + name);
      return asset;
    });
  }
  on(language, 'click', () => {
    locale = locale === 'tr' ? 'en' : 'tr';
    copy = strings[locale];
    savePreference('language', locale);
    refreshLocale();
  });
  on(sound, 'click', () => {
    muted = !muted;
    savePreference('muted', String(muted));
    syncSound();
    actions.sound(muted);
  });
  on(byId('start'), 'click', actions.start);
  on(byId('retry'), 'click', actions.start);
  on(byId('home'), 'click', actions.home);
  on(door, 'click', actions.door);
  on(light, 'click', actions.light);
  on(share, 'click', async () => {
    const data = actions.share(copy);
    try {
      if (navigator.share) {
        await navigator.share(data);
        return;
      }
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
    try {
      if (!navigator.clipboard) throw new Error();
      await navigator.clipboard.writeText(data.url);
      setText(share, copy.copied);
    } catch {
      shareUrl.value = data.url;
      shareUrl.hidden = false;
      shareUrl.select();
    }
  });
  refreshLocale();

  return {
    update, handle,
    setSeats(points) {
      seatPoints = points;
      seatButtons = points.map(({ x, y }, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'seat';
        button.style.left = x * 100 + '%';
        button.style.top = y * 100 + '%';
        button.setAttribute('aria-label', copy.seat + ' ' + (index + 1));
        on(button, 'pointerdown', () => button.classList.add('pointer-focused'));
        on(button, 'blur', () => button.classList.remove('pointer-focused'));
        on(button, 'keydown', () => button.classList.remove('pointer-focused'));
        on(button, 'click', event => {
          if (event.detail > 0 || event.pointerType) button.blur();
          actions.seat(index);
        });
        mirrorFrame.append(button);
        return button;
      });
    },
    seatPoint(index) {
      const point = seatPoints[index];
      if (!point) return null;
      const frame = mirrorFrame.getBoundingClientRect();
      return { x: frame.left + frame.width * point.x, y: frame.top + frame.height * point.y };
    },
    begin(view) {
      warmFaces();
      captionKey = undefined;
      followUp = 0;
      lastRoute = null;
      resultKey = null;
      shareUrl.hidden = true;
      setText(share, copy.share);
      setText(byId('night-title'), copy.night(view.night));
      setText(byId('night-rule'), copy.nightRules[view.night - 1]);
      setScreen('play');
      update(view);
    },
    home() {
      refreshNights();
      setScreen('intro');
    },
    error(key) {
      failure = key;
      setText(byId('error-message'), copy[key]);
      setScreen('error');
    }
  };
}
