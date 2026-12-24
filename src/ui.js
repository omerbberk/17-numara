import { strings } from './strings.js';
import { HUNTERS } from './stops.js';
import { ENDLESS, NIGHTS } from './nights.js';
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

// The notebook lists creatures from the road first, then the ones that sit among the riders.
const pages = [...HUNTERS.map(art => [art, 'cam-' + art]), ['absent', 'yuz-yok'], ['reversed', 'ters-isci'], ['copy', 'kadin']];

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
  const story = byId('story');
  const book = byId('book');
  const endless = byId('endless');
  const radio = byId('radio');
  const speech = byId('speech');
  const found = byId('found');
  let locale = readPreference('language') ?? (navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en');
  let copy = strings[locale] ?? strings.en;
  let muted = readPreference('muted') === 'true';
  let screen = 'intro';
  let lastView;
  let lastRoute;
  let captionKey;
  let captionUntil = 0;
  let followUp = 0;
  let call = null;
  let spoken = [];
  let storyNight = 0;
  const mirrorHints = ['hand', 'factory', 'coast', 'copy', 'human', 'visitor', 'echo'];
  // Hints fade out once a rule is a couple of nights old.
  const hintsUntil = { grave: 1, bridge: 2, echo: 3, lie: 6, factory: 3, coast: 3, overtake: 3, pry: 4, lamp: 5, copy: 6 };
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
      'door-label': copy.door, 'loss-label': copy.losses, share: copy.share,
      'radio-label': copy.radio, 'open-book': copy.book, 'book-title': copy.book, 'close-book': copy.close,
      'beings-label': copy.creatures, 'clues-label': copy.clues, 'endless-label': copy.endless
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
    if (screen === 'story') showStory(storyNight);
    if (screen === 'book') fillBook();
    if (failure) setText(byId('error-message'), copy[failure]);
  }

  function refreshNights() {
    const { night, unlocked, record } = actions.progress();
    endless.disabled = unlocked < ENDLESS;
    endless.setAttribute('aria-pressed', String(night === ENDLESS));
    setText(byId('endless-note'), endless.disabled ? copy.endlessLocked : record ? copy.record(record) : '');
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
    story.hidden = next !== 'story';
    book.hidden = next !== 'book';
    if (next !== 'play') clearTalk();
    error.hidden = next !== 'error';
    if (next === 'result') byId('retry').focus({ preventScroll: true, focusVisible: false });
  }

  function measure() {
    if (!mirror.hidden) game.style.setProperty('--mirror-bottom', mirror.getBoundingClientRect().bottom + 'px');
  }

  function clearTalk() {
    call = null;
    spoken = [];
    radio.hidden = true;
    speech.replaceChildren();
  }

  function showStory(night) {
    storyNight = night;
    const [title, text, voice] = copy.story[night - 1];
    const last = night === NIGHTS.length;
    byId('story-image').src = art.imageSource(last ? 'son-ayna' : 'ipucu-' + night);
    story.toggleAttribute('data-last', last);
    setText(byId('story-title'), title);
    setText(byId('story-text'), text);
    setText(byId('story-voice'), voice ?? '');
    byId('story-voice').hidden = !voice;
    setText(byId('story-next'), last ? copy.goOn : copy.start);
    setScreen('story');
    byId('story-next').focus({ preventScroll: true, focusVisible: false });
  }

  function fillBook() {
    const { seen, unlocked } = actions.progress();
    const page = (image, known, title, ...notes) => {
      const item = document.createElement('li');
      const picture = document.createElement('i');
      picture.style.backgroundImage = `url("${image}")`;
      picture.toggleAttribute('data-figure', image.endsWith('/kadin.webp'));
      item.append(picture);
      item.toggleAttribute('data-unknown', !known);
      const words = document.createElement('div');
      for (const [index, note] of [title, ...notes].entries()) {
        const line = document.createElement(index ? 'p' : 'h4');
        line.textContent = note;
        words.append(line);
      }
      item.append(words);
      return item;
    };
    byId('beings').replaceChildren(...pages.map(([name, picture]) => seen.has(name) ?
      page(art.imageSource(picture), true, ...copy.beings[name]) :
      page(art.imageSource(picture), false, '?', copy.unknown)));
    byId('clues').replaceChildren(...copy.story.map(([title, ...text], index) => {
      const known = unlocked > index + 1;
      const image = index + 1 === NIGHTS.length ? 'son-ayna' : 'ipucu-' + (index + 1);
      return known ? page(art.imageSource(image), true, title, ...text) :
        page('', false, '?', copy.unknownClue(index + 1));
    }));
  }

  function showResult(view) {
    const key = locale + view.ending;
    if (resultKey === key) return;
    resultKey = key;
    resultFace.hidden = !view.face;
    if (view.face) resultFace.src = art.imageSource(view.face);
    const last = view.night === NIGHTS.length;
    const { found: names, total, record, fresh } = actions.progress();
    const forever = view.night === ENDLESS;
    setText(byId('retry'), view.passed ? last ? copy.endless : copy.next : forever ? copy.again : copy.retry);
    found.hidden = !names.length;
    setText(found, names.length ? copy.found(names.map(name => copy.beings[name][0]).join(', ')) : '');
    setText(byId('end-title'), copy[view.ending === 'home' ?
      !view.humansHome ? 'emptyEnd' : !view.passed ? 'fewEnd' : last ? 'lastEnd' : 'homeEnd' :
      view.ending === 'door' ? 'doorEnd' : 'mirrorEnd']);
    if (forever) setText(byId('tally'), copy.survived(total, record, fresh));
    else setText(byId('tally'), copy.tally(view.humansHome, view.humansPossible) +
      (view.ending === 'home' && !view.passed ? ' ' + copy.fewLine : ''));
    const entries = view.losses.flatMap((number, index) => {
      const item = document.createElement('li');
      item.textContent = copy.lost(copy[actions.stopKind(index)], number);
      return [item];
    });
    lossList.replaceChildren(...entries);
    byId('losses').hidden = forever || entries.length === 0;
  }

  function update(view) {
    lastView = view;
    if (['intro', 'error', 'story', 'book'].includes(screen)) return;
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
    const routeKey = locale + view.round + '-' + view.stopIndex;
    if (lastRoute !== routeKey) {
      lastRoute = routeKey;
      setText(routeNumber, view.stopKind === 'son' ? copy.dawn : view.night === ENDLESS ?
        copy.stop + ' ' + (view.round * view.stopCount + view.stopIndex + 1) :
        copy.stop + ' ' + (view.stopIndex + 1) + '/' + view.stopCount);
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
    setText(lightStatus, view.lampOut ? copy.lightCabin : view.canLight ? copy.lightCreature :
      view.fearless ? copy.lightUseless : copy.flashes(view.flashes));
    updateTalk(view);
    nightCard.hidden = view.time > 3.7;
    door.toggleAttribute('data-waiting', view.coming || view.calm);
    door.toggleAttribute('data-pressed', view.phase === 'closing' && view.seconds < 0.16);
    if (followUp && view.time >= followUp) {
      followUp = 0;
      if (view.board.some(rider => rider?.kind === 'absent')) showCaption('factory', view);
    }
    const captionActive = Boolean(captionKey && view.time < captionUntil);
    caption.hidden = !captionActive;
    if (captionActive) setText(caption, captionKey.startsWith('meet-') ?
      copy.beings[captionKey.slice(5)].filter((_, index) => index !== 1).join('. ') : copy[captionKey]);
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

  // The dispatcher stays readable until the door has been open for a moment.
  function updateTalk(view) {
    const listening = Boolean(call) && !view.lampOut && (['road', 'approach', 'opening'].includes(view.phase) ||
      view.phase === 'open' && view.seconds < 2.6);
    if (call && ['open', 'closing'].includes(view.phase) && !listening) call = null;
    radio.hidden = !listening;
    if (listening) setText(byId('radio-text'), copy[call.place] + ': ' + copy.calls[call.message]);
    game.style.setProperty('--radio-height', (listening ? radio.offsetHeight + 6 : 0) + 'px');
    if (spoken.length && view.time >= spoken[0].until) {
      spoken.shift();
      speech.firstElementChild?.remove();
    }
  }

  function say(event, view) {
    const line = document.createElement('li');
    line.textContent = '“' + (event.line === 'lure' ? copy.lure : copy.lines[event.voice][event.line]) + '”';
    speech.append(line);
    spoken.push({ until: view.time + 3.9 });
    if (spoken.length > 3) {
      spoken.shift();
      speech.firstElementChild.remove();
    }
  }

  function showCaption(key, view) {
    if (view.night > (hintsUntil[key] ?? Infinity)) return;
    captionKey = key;
    captionUntil = view.time + (key === 'first' ? TUNING.garageGrace : TUNING.captionLength);
    // Hints about the seats sit right under the mirror, where the answer is.
    const area = caption.parentElement;
    area.toggleAttribute('data-mirror', mirrorHints.includes(key));
  }

  function handle(event, view) {
    let key;
    if (event.type === 'radio') {
      call = event;
      if (event.lie) key = 'lie';
    }
    if (event.type === 'speak') {
      say(event, view);
      if (event.echo) key = 'echo';
    }
    if (event.type === 'meet' && event.fresh && view.night > 1) key = 'meet-' + event.art;
    if (event.type === 'open') {
      if (view.night === 1 && event.stopIndex === 0) key = 'first';
      if (event.stopType === 'takip') key = 'grave';
      if (event.stopType === 'bekle' || event.stopType === 'tuzak') key = 'bridge';
    }
    if (event.type === 'board' && event.kind === 'human' && view.night === 1 && view.stopIndex === 0) key = 'firstBoarded';
    if (event.type === 'closing' && captionKey?.startsWith('first')) captionKey = undefined;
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
  on(endless, 'click', () => {
    actions.night(ENDLESS);
    refreshNights();
  });
  on(byId('story-next'), 'click', actions.storyNext);
  function closeBook() {
    setScreen('intro');
    byId('open-book').focus({ preventScroll: true });
  }
  on(byId('open-book'), 'click', () => {
    fillBook();
    setScreen('book');
    byId('close-book').focus({ preventScroll: true, focusVisible: false });
  });
  on(byId('close-book'), 'click', closeBook);
  on(document, 'keydown', event => {
    if (event.key === 'Escape' && screen === 'book') closeBook();
  });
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
  on(window, 'resize', measure);
  refreshLocale();

  return {
    update, handle,
    story: showStory,
    result(view) {
      setScreen('result');
      update(view);
    },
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
      clearTalk();
      setText(byId('night-title'), view.night === ENDLESS ? copy.round(view.round + 1) : copy.night(view.night));
      setText(byId('night-rule'), copy.nightRules[view.night - 1]);
      setScreen('play');
      measure();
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
