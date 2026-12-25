import { strings } from './strings.js';
import { HUNTERS, WALKERS } from './stops.js';
import { DAILY, ENDLESS, hintNight, isEndless, NIGHTS } from './nights.js';
import { ITEMS, TUNING } from './sim.js';
import { CLUES, FOUND_AFTER, HOME_AT, partsTold, SECRET } from './story.js';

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
const pages = [...HUNTERS.map(art => [art, 'cam-' + art]), ['absent', 'yuz-yok'], ['reversed', 'ters-isci'], ['copy', 'kadin'], ['17', 'on-17']];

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
  const daily = byId('daily');
  const silent = byId('silent');
  const fare = byId('fare');
  const items = byId('items');
  const badge = byId('item-badge');
  const ward = byId('ward');
  const starter = byId('starter');
  const sign = byId('sign');
  const card = byId('card');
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
  let storySecret = false;
  let warped = false;
  const mirrorHints = ['hand', 'factory', 'coast', 'copy', 'human', 'visitor', 'echo', 'bell', 'falseBell', 'missed', 'slipped', 'fareOld', 'fooled', 'tail', 'tailGone'];
  // Hints fade out once a rule is a couple of nights old.
  const hintsUntil = {
    grave: 1, bridge: 2, echo: 4, lie: 12, factory: 4, coast: 4, overtake: 4, pry: 6, lamp: 9, copy: 9,
    bell: 4, falseBell: 4, aheadHuman: 6, aheadHunter: 6, aheadReversed: 6, stall: 10, printless: 6,
    fareNew: 7, fareOld: 8, noteTrue: 10, noteLie: 11, forkHint: 12, tail: 13, tailGone: 13
  };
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

  const itemButtons = ITEMS.map(name => {
    const button = document.createElement('button');
    button.type = 'button';
    const picture = document.createElement('i');
    picture.style.backgroundImage = `url("${art.imageSource('esya-' + name)}")`;
    button.append(picture, document.createElement('span'));
    button.addEventListener('click', () => {
      actions.item(name);
      refreshNights();
    }, { signal });
    items.append(button);
    return button;
  });

  const fareButtons = [0, 1, 2].map(index => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => actions.pay(index), { signal });
    byId('fare-options').append(button);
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
      start: copy.start, home: copy.home, 'light-label': copy.light, 'counter-label': copy.count,
      'door-label': copy.door, 'loss-label': copy.losses, share: copy.share,
      'radio-label': copy.radio, 'open-book': copy.book, 'book-title': copy.book, 'close-book': copy.close,
      'beings-label': copy.creatures, 'clues-label': copy.clues, 'endless-label': copy.endless,
      'silent-label': copy.silent, 'riders-label': copy.riders, 'fare-ask': copy.fareAsk, 'card-save': copy.save, 'card-copy': copy.copyText, 'card-close': copy.close
    };
    for (const [id, value] of Object.entries(text)) setText(byId(id), value);
    setText(language, locale === 'tr' ? 'EN' : 'TR');
    language.setAttribute('aria-label', locale === 'tr' ? 'English' : 'Türkçe');
    mirror.setAttribute('aria-label', copy.mirrorLabel);
    nights.setAttribute('aria-label', copy.nights);
    items.setAttribute('aria-label', copy.items);
    refreshNights();
    seatButtons.forEach((button, index) => button.setAttribute('aria-label', copy.seat + ' ' + (index + 1)));
    shareUrl.setAttribute('aria-label', copy.shareLink);
    syncSound();
    lastRoute = null;
    resultKey = null;
    if (lastView) update(lastView);
    if (screen === 'story') showStory(storyNight, storySecret);
    if (screen === 'book') fillBook();
    if (failure) setText(byId('error-message'), copy[failure]);
  }

  function refreshNights() {
    const { night, unlocked, record, clean, item, today, silent: hushed, quiet, day, winter } = actions.progress();
    setText(byId('daily-label'), copy.dailyName(day, winter));
    daily.toggleAttribute('data-winter', winter);
    silent.disabled = unlocked < ENDLESS || night === DAILY;
    silent.setAttribute('aria-pressed', String(hushed && !silent.disabled));
    setText(byId('silent-note'), unlocked < ENDLESS ? copy.silentLocked : night === DAILY ? copy.silentDaily : hushed ? copy.silentOn : copy.silentOff);
    endless.disabled = unlocked < ENDLESS;
    endless.setAttribute('aria-pressed', String(night === ENDLESS));
    setText(byId('endless-note'), endless.disabled ? copy.endlessLocked : record ? copy.record(record) : '');
    daily.disabled = unlocked < 2;
    daily.setAttribute('aria-pressed', String(night === DAILY));
    setText(byId('daily-note'), daily.disabled ? copy.dailyLocked : today.tries ? copy.dailyBest(today.best) : copy.dailyNew);
    itemButtons.forEach((button, index) => {
      const name = ITEMS[index];
      const locked = unlocked <= FOUND_AFTER[name];
      button.disabled = locked || night === DAILY;
      button.setAttribute('aria-pressed', String(!button.disabled && item === name));
      button.setAttribute('aria-label', copy.item[name][0] + (locked ? ', ' + copy.itemLocked(FOUND_AFTER[name]) : ''));
      setText(button.lastElementChild, locked ? copy.itemLocked(FOUND_AFTER[name]) : copy.item[name][0]);
    });
    items.hidden = byId('item-note').hidden = unlocked < 2;
    setText(byId('item-note'), night === DAILY ? copy.itemDaily : item ? copy.item[item][1] : copy.itemPicked);
    nightButtons.forEach((button, index) => {
      const number = index + 1;
      button.toggleAttribute('data-clean', clean.has(number));
      button.toggleAttribute('data-quiet', quiet.has(number));
      button.disabled = number > unlocked;
      button.setAttribute('aria-pressed', String(number === night));
      button.setAttribute('aria-label', copy.night(number) + (number > unlocked ? ', ' + copy.locked : (clean.has(number) ? ', ' + copy.cleanNight : '') + (quiet.has(number) ? ', ' + copy.silentNight : '')));
    });
    setText(byId('rule-door'), hushed && !silent.disabled ? copy.silentRule : night === DAILY && winter ? copy.winterRule : copy.nightRules[night - 1]);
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
    card.hidden = next !== 'card';
    badge.hidden = next !== 'play' || !lastView?.item;
    if (next !== 'play') ward.hidden = true;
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

  function showStory(night, secret = false) {
    storyNight = night;
    storySecret = secret;
    const [title, text, voice] = secret ? copy.secret : copy.story[night - 1];
    const last = night === NIGHTS.length;
    byId('story-image').src = art.imageSource(secret ? SECRET : CLUES[night - 1]);
    story.toggleAttribute('data-last', last && !secret);
    story.toggleAttribute('data-secret', secret);
    setText(byId('story-title'), title);
    setText(byId('story-text'), text);
    setText(byId('story-voice'), voice ?? '');
    byId('story-voice').hidden = !voice;
    setText(byId('story-next'), last ? copy.goOn : copy.start);
    setScreen('story');
    byId('story-next').focus({ preventScroll: true, focusVisible: false });
  }

  function fillBook() {
    const { seen, unlocked, clean, secret, trips, winter } = actions.progress();
    const page = (image, known, title, ...notes) => {
      const item = document.createElement('li');
      const picture = document.createElement('i');
      picture.style.backgroundImage = `url("${image}")`;
      picture.toggleAttribute('data-figure', WALKERS.some(name => image.endsWith('/' + name + '.webp')));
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
    if (winter && seen.has('karakoncolos')) {
      const lore = document.createElement('small');
      lore.textContent = copy.winterLore;
      byId('beings').children[HUNTERS.indexOf('karakoncolos')].lastElementChild.append(lore);
    }
    const clues = copy.story.map(([title, ...text], index) => {
      const known = unlocked > index + 1;
      return known ? page(art.imageSource(CLUES[index]), true, title, ...text) :
        page('', false, '?', copy.unknownClue(index + 1));
    });
    const [title, ...text] = copy.secret;
    if (unlocked > NIGHTS.length) clues.push(secret ? page(art.imageSource(SECRET), true, title, ...text) : page('', false, '?', copy.secretHint));
    byId('clues').replaceChildren(...clues);
    byId('riders').replaceChildren(...WALKERS.map(name => {
      const count = trips[name] ?? 0;
      const told = partsTold(count);
      const [called, ...parts] = copy.rider[name];
      const entry = told ? page(art.imageSource(name), true, called, ...parts.slice(0, told)) : page(art.imageSource(name), false, '?', copy.riderLocked);
      if (told && told < parts.length) {
        const more = document.createElement('small');
        more.textContent = copy.riderNext(HOME_AT[told] - count);
        entry.lastElementChild.append(more);
      }
      return entry;
    }));
    setText(byId('clean-note'), copy.clean(clean.size, NIGHTS.length));
  }

  function showResult(view) {
    const key = locale + view.ending;
    if (resultKey === key) return;
    resultKey = key;
    resultFace.hidden = !view.face;
    if (view.face) resultFace.src = art.imageSource(view.face);
    const last = view.night === NIGHTS.length;
    const { found: names, total, record, fresh, today } = actions.progress();
    const forever = isEndless(view.night);
    setText(byId('retry'), view.passed ? last ? copy.endless : copy.next : forever ? copy.again : copy.retry);
    found.hidden = !names.length;
    setText(found, names.length ? copy.found(names.map(name => (copy.beings[name] ?? copy.rider[name])[0]).join(', ')) : '');
    setText(byId('end-title'), copy[view.ending === 'home' ?
      !view.humansHome ? 'emptyEnd' : !view.passed ? 'fewEnd' : last ? 'lastEnd' : 'homeEnd' :
      { door: 'doorEnd', mirror: 'mirrorEnd', road: 'roadEnd', late: 'roadLate', stall: 'stallEnd', bridge: 'bridgeEnd', tail: 'tailEnd', ask: 'askEnd', askLate: 'askLate' }[view.ending]]);
    if (view.night === DAILY) setText(byId('tally'), copy.dailyResult(total, today.tries));
    else if (forever) setText(byId('tally'), copy.survived(total, record, fresh));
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
    if (['intro', 'error', 'story', 'book', 'card'].includes(screen)) return;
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
    const routeKey = locale + view.night + '-' + view.round + '-' + view.stopIndex;
    if (lastRoute !== routeKey) {
      lastRoute = routeKey;
      setText(routeNumber, view.stopKind === 'son' ? copy.dawn : copy.stop + ' ' + view.stopNumber +
        (isEndless(view.night) ? '' : '/' + view.stopCount));
      setText(stopName, copy[view.stopKind]);
    }
    setText(count, String(view.count).padStart(2, '0'));
    const { stall } = view;
    const ahead = view.ask ? null : view.ahead;
    const fork = view.fork?.open ? view.fork : null;
    const other = fork?.left === 'bridge' ? 'long' : 'bridge';
    setText(byId('door-label'), stall ? copy.ignition : ahead ? copy.halt : fork ? copy.toLeft : copy.door);
    setText(byId('light-label'), ahead ? copy.horn : fork ? copy.toRight : copy.light);
    setText(status, stall ? stall.jam ? copy.flooded : copy.ignitionHelp : view.ask ? copy.askHelp : ahead ? copy.haltHelp : fork ? copy.roads[fork.left] :
      view.braking ? copy.braking : !view.canClose ? copy[view.phase] ?? '' : view.pry >= 0 ? copy.pull :
        view.alighting ? copy.gettingOff : view.coming ? copy.coming : view.calm ? copy.nobody : copy.doorHelp);
    updateExtras(view);
    door.disabled = !view.canClose;
    door.toggleAttribute('data-alarm', view.pry >= 0);
    light.hidden = view.maxFlashes === 0;
    light.disabled = !view.canLight;
    light.toggleAttribute('data-alarm', view.lampOut);
    light.toggleAttribute('data-lit', view.flash > 0);
    setText(lightStatus, ahead ? copy.hornHelp : fork ? copy.roads[other] : view.lampOut ? copy.lightCabin : view.canLight ? copy.lightCreature :
      view.fearless ? copy.lightUseless : copy.flashes(view.flashes));
    updateTalk(view);
    nightCard.hidden = view.time > 3.7;
    door.toggleAttribute('data-waiting', view.coming || view.calm || view.alighting);
    door.toggleAttribute('data-pressed', view.phase === 'closing' && view.seconds < 0.16);
    if (followUp && view.time >= followUp) {
      followUp = 0;
      if (view.board.some(rider => rider?.kind === 'absent')) showCaption('factory', view);
    }
    const captionActive = Boolean(captionKey && view.time < captionUntil);
    caption.hidden = !captionActive;
    if (captionActive) setText(caption, captionKey.startsWith('meet-') ?
      copy.beings[captionKey.slice(5)].filter((_, index) => index !== 1).join('. ') : copy[captionKey]);
    mirror.toggleAttribute('data-alert', captionActive && ['factory', 'coast', 'copy', 'visitor', 'bell', 'slipped', 'fareOld', 'fooled'].includes(captionKey) || Boolean(view.tail?.near));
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

  function updateExtras(view) {
    setText(sign, view.stopLamp ? copy.stopLamp : copy.sign);
    sign.toggleAttribute('data-lit', view.stopLamp);
    starter.hidden = !view.stall;
    if (view.stall) {
      const { needle, from, to, jam, done } = view.stall;
      byId('starter-zone').style.insetInline = `${from * 100}% ${100 - to * 100}%`;
      byId('starter-needle').style.insetInlineStart = needle * 100 + '%';
      starter.toggleAttribute('data-jam', jam);
      starter.toggleAttribute('data-done', done);
    }
    const spent = view.item === 'nazar' && !view.ward;
    badge.hidden = !view.item || screen !== 'play';
    game.toggleAttribute('data-item', Boolean(view.item));
    updateFare(view);
    if (view.item) {
      const picture = 'esya-' + view.item + (spent ? '-kirik' : '');
      if (badge.dataset.picture !== picture) {
        badge.dataset.picture = picture;
        badge.style.backgroundImage = `url("${art.imageSource(picture)}")`;
      }
      badge.setAttribute('aria-label', copy.item[view.item][0]);
    }
    // Players without sound can read the cassette from its picture.
    const warp = Math.max(0, view.tape);
    badge.toggleAttribute('data-warped', warp > 0.3);
    if (warp > 0.3 && !warped) {
      warped = true;
      showCaption('tapeWarps', view);
    }
    ward.hidden = view.warded <= 0 || screen !== 'play';
    if (!ward.hidden) {
      if (!ward.src) ward.src = art.imageSource('esya-nazar-kirik');
      ward.style.opacity = String(Math.min(1, view.warded * 1.6));
      ward.style.scale = String(1.25 - view.warded * 0.25);
    }
  }

  // The tray lies on the dashboard, as far from the mirror as it gets.
  function updateFare(view) {
    const { ask } = view;
    fare.hidden = !view.fare && (!ask || Boolean(ask.outcome));
    fare.toggleAttribute('data-ask', Boolean(ask));
    if (ask) {
      const { question, right, wrong } = copy.riddles[ask.question];
      setText(byId('fare-text'), '“' + question + '”');
      setText(byId('fare-ask'), view.round ? copy.askHelp : copy.askRule);
      fareButtons.forEach((button, index) => {
        const option = ask.options[index];
        setText(button, (option.right ? right : wrong)[option.text]);
        button.disabled = !ask.ready;
      });
      byId('fare-time').style.scale = ask.left + ' 1';
      return;
    }
    if (!view.fare) return;
    setText(byId('fare-ask'), copy.fareAsk);
    const { old, given, price, options, left, ready } = view.fare;
    const picture = 'para-' + (old ? 'eski' : given);
    if (fare.dataset.picture !== picture) {
      fare.dataset.picture = picture;
      byId('fare-coin').style.backgroundImage = `url("${art.imageSource(picture)}")`;
    }
    setText(byId('fare-text'), copy.fare(price, given));
    fareButtons.forEach((button, index) => {
      setText(button, String(options[index]));
      button.disabled = !ready;
    });
    byId('fare-time').style.scale = left + ' 1';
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

  // Riders whose story has been told to the end have something else to say.
  const lineOf = ({ voice, line }) => line === 1 && partsTold(actions.progress().trips[voice] ?? 0) === HOME_AT.length ? 2 : line;

  function say(event, view) {
    const line = document.createElement('li');
    line.textContent = '“' + (event.line === 'lure' ? copy.lure : copy.lines[event.voice][lineOf(event)]) + '”';
    speech.append(line);
    spoken.push({ until: view.time + 3.9 });
    if (spoken.length > 3) {
      spoken.shift();
      speech.firstElementChild.remove();
    }
  }

  function showCaption(key, view) {
    if (view.silent) return;
    if (hintNight(view.night, view.round) > (hintsUntil[key] ?? Infinity)) return;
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
    if (event.type === 'meet' && view.snow) key = 'printless';
    if (event.type === 'meet' && event.fresh && view.night > 1) key = 'meet-' + event.art;
    if (event.type === 'bell') key = event.real ? 'bell' : 'falseBell';
    if (event.type === 'ahead') key = { human: 'aheadHuman', hunter: 'aheadHunter', reversed: 'aheadReversed' }[event.who];
    if (['missed', 'passedBy', 'slipped', 'stall'].includes(event.type)) key = event.type;
    if (event.type === 'ward') key = 'warded';
    if (event.type === 'fare') key = event.old ? 'fareOld' : 'fareNew';
    if (event.type === 'note') key = event.lie ? 'noteLie' : 'noteTrue';
    if (event.type === 'fork') key = 'forkHint';
    if (event.type === 'answer' && event.right) key = 'askRight';
    if (['walkout', 'fooled', 'tail', 'tailGone'].includes(event.type)) key = event.type;
    if (['paid', 'refused', 'withdrawn'].includes(event.type) && captionKey?.startsWith('fare') || event.type === 'turn' && captionKey === 'forkHint') captionKey = undefined;
    if (['stopFor', 'horn', 'started'].includes(event.type) && /^(ahead|stall)/.test(captionKey ?? '')) captionKey = undefined;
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
    preloadedFaces = [...HUNTERS, 'yok', '17', 'dere'].map(name => {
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
  on(daily, 'click', () => {
    actions.night(DAILY);
    refreshNights();
  });
  on(silent, 'click', () => {
    actions.silent();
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
    if (event.key === 'Escape' && screen === 'card') closeCard();
  });
  on(door, 'click', actions.door);
  on(light, 'click', actions.light);
  let cardUrl = '';
  function closeCard() {
    if (cardUrl) URL.revokeObjectURL(cardUrl);
    cardUrl = '';
    byId('card-image').removeAttribute('src');
    setScreen('result');
  }
  on(byId('card-close'), 'click', closeCard);
  on(byId('card-copy'), 'click', async () => {
    try {
      await navigator.clipboard.writeText(byId('card-text').textContent);
      setText(byId('card-copy'), copy.textCopied);
    } catch {
      getSelection().selectAllChildren(byId('card-text'));
    }
  });

  async function shareCard({ blob, text, url }) {
    const file = new File([blob], 'son-dolmus.png', { type: 'image/png' });
    const data = { files: [file], text, ...(url && { url }) };
    // Phones open their own share sheet; computers get the picture to save.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    if (screen !== 'result') return;
    cardUrl = URL.createObjectURL(blob);
    byId('card-image').src = byId('card-save').href = cardUrl;
    setText(byId('card-text'), url ? text + ' ' + url : text);
    setText(byId('card-copy'), copy.copyText);
    setScreen('card');
    byId('card-save').focus({ preventScroll: true, focusVisible: false });
  }

  on(share, 'click', async () => {
    const data = await actions.share(copy, locale);
    if (data.blob) {
      shareCard(data);
      return;
    }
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
      warped = view.round > 0 && warped;
      followUp = 0;
      lastRoute = null;
      resultKey = null;
      shareUrl.hidden = true;
      setText(share, copy.share);
      clearTalk();
      setText(byId('night-title'), view.night === DAILY && !view.round ? copy.dailyName(actions.progress().day, view.winter) :
        isEndless(view.night) ? copy.round(view.round + 1) : copy.night(view.night));
      setText(byId('night-rule'), view.silent ? copy.silentRule : view.winter ? copy.winterRule : copy.nightRules[view.night - 1]);
      setScreen('play');
      measure();
      update(view);
    },
    // What gets written on the window and on the road sign.
    words: {
      note: ({ key, who }) => copy.writing[key](copy.named[who]),
      get roads() { return copy.roads; }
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
