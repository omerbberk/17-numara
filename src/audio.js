import { TUNING } from './sim.js';

export function createAudio(muted) {
  let context;
  let master;
  let engine;
  let roadNoise;
  let radio;
  let noise;
  let motor;
  let motorFilter;
  let nextBeat = 0;
  let impactAtStop = -1;
  let output;
  let nextNote = 0;
  let note = 0;
  const effects = new Set();

  function filter(type, frequency, q = 0.7) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  function loop(frequency, gain, type) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const tone = filter(type, frequency);
    const volume = context.createGain();
    volume.gain.value = gain;
    source.connect(tone).connect(volume).connect(master);
    source.start();
    return volume;
  }

  function start() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.72;
      master.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
      motor = context.createOscillator();
      motor.type = 'sawtooth';
      motor.frequency.value = 31;
      engine = context.createGain();
      engine.gain.value = 0;
      motorFilter = filter('lowpass', 117);
      motor.connect(motorFilter).connect(engine).connect(master);
      motor.start();
      roadNoise = loop(2800, 0, 'highpass');
      radio = loop(1720, 0, 'bandpass');
    }
    if (!document.hidden && context.state !== 'running') context.resume().catch(() => {});
  }

  // Places everything `play` starts around the driver's head: +x is the door, +z the seats behind.
  function from(x, y, z, play) {
    const panner = context.createPanner();
    panner.panningModel = 'HRTF';
    panner.rolloffFactor = 0;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    panner.connect(master);
    output = { node: panner, playing: 0 };
    play();
    output = null;
  }
  const atDoor = play => from(1, -0.1, -0.15, play);
  const onRoad = play => from(0.1, 0, -1, play);
  const atSeat = (seat, play) => seat >= 0 ? from((seat % 3 - 1) * 0.75, 0, 0.7 + Math.floor(seat / 3) * 0.35, play) : atDoor(play);

  function envelope(source, tone, gain, length, delay = 0, hold = 0) {
    const startTime = context.currentTime + delay;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, startTime);
    volume.gain.exponentialRampToValueAtTime(gain, startTime + 0.012);
    if (hold) volume.gain.setValueAtTime(gain, startTime + hold);
    volume.gain.exponentialRampToValueAtTime(0.0001, startTime + length);
    const place = output;
    if (place) place.playing++;
    source.connect(tone).connect(volume).connect(place?.node ?? master);
    effects.add(source);
    source.onended = () => {
      source.disconnect();
      tone.disconnect();
      volume.disconnect();
      if (place && --place.playing === 0) place.node.disconnect();
      effects.delete(source);
    };
    source.start(startTime);
    source.stop(startTime + length + 0.012);
  }

  function air(length, gain, frequency, type = 'bandpass', delay = 0, hold = 0) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    envelope(source, filter(type, frequency, 1.3), gain, length, delay, hold);
  }

  function tone(from, to, length, gain, wave = 'sine', delay = 0, hold = 0) {
    const source = context.createOscillator();
    source.type = wave;
    const now = context.currentTime + delay;
    source.frequency.setValueAtTime(from, now);
    source.frequency.exponentialRampToValueAtTime(to, now + length);
    envelope(source, filter('lowpass', from * 4), gain, length, delay, hold);
  }

  // Wordless voices: the same line always comes out with exactly the same melody.
  const pitches = { kadin: 206, isci: 121, yasli: 97, ogrenci: 154, hemsire: 231, bekci: 109 };
  const vowels = [[640, 0.11], [430, 0.09], [820, 0.13], [350, 0.10], [560, 0.12]];

  function murmur(pitch, salt, syllables, gain, delay = 0, radioed = false, pace = 1) {
    let at = delay;
    for (let index = 0; index < syllables; index++) {
      const roll = Math.imul(salt * 31 + index * 17 + 7, 2654435761) >>> 0;
      const [formant, length] = vowels[roll % vowels.length];
      const lift = pitch * (1 + ((roll >>> 8) % 100 - 50) / 260 - index * 0.012);
      const source = context.createOscillator();
      source.type = 'sawtooth';
      source.frequency.setValueAtTime(lift, context.currentTime + at);
      source.frequency.linearRampToValueAtTime(lift * 0.93, context.currentTime + at + length * pace);
      envelope(source, filter('bandpass', radioed ? 1500 + formant * 0.6 : formant * (pitch > 170 ? 1.25 : 1), radioed ? 2.6 : 1.7),
        gain, length * pace + 0.05, at);
      at += (length + ((roll >>> 16) % 5) * 0.012) * pace;
    }
    return at;
  }

  function speak({ voice, line }) {
    const salt = voice.length * 7 + voice.charCodeAt(0) + (line === 'lure' ? 5 : line * 3);
    murmur(pitches[voice], salt, line === 'lure' ? 4 : 6 + salt % 3, 0.23);
  }

  function dispatch(call) {
    air(0.07, 0.17, 2100);
    air(1.9, 0.05, 1900, 'bandpass', 0.05, 1.5);
    const end = murmur(call.lie ? 83 : 132, call.message.length * 5 + call.place.length, 11, 0.19, 0.14, true, call.lie ? 1.32 : 1);
    // The real dispatcher always signs off. The other one just stays on the line.
    if (call.lie) air(1.1, 0.07, 480, 'bandpass', end);
    else tone(1240, 1235, 0.11, 0.075, 'sine', end + 0.04, 0.07);
  }

  // A short tune for the old cassette, made up for this game: [semitones, beats].
  const tune = [[0, 2], [1, 1], [4, 1], [5, 2], [4, 1], [1, 1], [0, 3], [null, 1], [5, 1], [7, 1], [8, 2], [7, 1], [5, 1],
    [4, 1], [5, 1], [1, 3], [null, 1], [8, 1], [7, 1], [5, 1], [4, 1], [1, 2], [0, 1], [-2, 1], [0, 4], [null, 2]];

  function playTape(warp, time) {
    if (time < nextNote) return;
    const [step, beats] = tune[note++ % tune.length];
    const length = beats * 0.29 * (1 + warp * 0.9);
    nextNote = time + length;
    if (step === null) return;
    const pitch = 294 * 2 ** (step / 12) * (1 - warp * (0.10 + 0.16 * Math.abs(Math.sin(note * 2.7))));
    from(0.25, -0.35, -0.8, () => {
      tone(pitch, pitch * (1 - warp * 0.22), length * 1.15, 0.05 + warp * 0.035, 'triangle', 0, length * 0.35);
      tone(pitch * 2.01, pitch * (2 - warp * 0.7), length * 0.7, 0.013 + warp * 0.012, 'sawtooth');
      if (warp > 0.3) air(length, 0.035 * warp, 900);
    });
  }

  function crank(beats) {
    for (let index = 0; index < beats; index++) {
      tone(104, 71, 0.075, 0.24, 'sawtooth', index * 0.092);
      air(0.05, 0.07, 1300, 'bandpass', index * 0.092);
    }
  }

  function coin() {
    tone(2310, 1710, 0.18, 0.12, 'sine');
    tone(3850, 2610, 0.16, 0.085, 'sine', 0.052);
    tone(1220, 860, 0.13, 0.062, 'triangle', 0.096);
  }

  return {
    start,
    setMuted(value) {
      muted = value;
      if (context) master.gain.setTargetAtTime(value ? 0 : 0.72, context.currentTime, 0.03);
    },
    pause() {
      context?.suspend().catch(() => {});
    },
    reset() {
      for (const source of effects) source.stop();
      nextBeat = nextNote = note = 0;
      impactAtStop = -1;
    },
    update(view, active) {
      if (!context || context.state !== 'running') return;
      const driving = view.moving;
      const dead = Boolean(view.stall && !view.stall.done);
      const outside = view.phase !== 'strike' && view.phase !== 'result';
      const now = context.currentTime;
      const silent = view.hush || view.calm;
      const breathing = view.omen === 'breath';
      motor.frequency.setTargetAtTime((driving ? 37 + Math.sin(view.time * 1.3) * 2 : 29) - view.danger * 8, now, 0.15);
      motorFilter.frequency.setTargetAtTime(119 - view.danger * 50, now, 0.16);
      engine.gain.setTargetAtTime(active && outside && !dead ? silent ? 0.012 : driving ? 0.105 : 0.063 : 0, now, 0.13);
      roadNoise.gain.setTargetAtTime(active && outside ? dead ? 0.013 : silent ? 0.004 : (0.028 + view.door * 0.038) * (view.snow ? 0.3 : 1) : 0, now, 0.16);
      radio.gain.setTargetAtTime(active && outside && !silent && !view.dark && !view.lampOut && !breathing ? 0.024 : 0, now, 0.08);
      if (view.tape >= 0 && active && outside && !muted) playTape(view.tape, view.time);
      if (view.heartbeat && outside && !muted && !view.hush && view.time >= nextBeat) {
        nextBeat = view.time + 0.76;
        tone(63, 37, 0.16, 0.24);
        tone(54, 31, 0.18, 0.16, 'sine', 0.20);
      }
    },
    event(event, view) {
      if (!context || context.state !== 'running' || muted) return;
      switch (event.type) {
        case 'approach':
          air(TUNING.approach, 0.14, 450);
          break;
        case 'opening':
        case 'closing':
          atDoor(() => {
            air(event.type === 'opening' ? TUNING.opening : TUNING.closing, 0.24, 1450);
            tone(87, 45, 0.16, 0.12, 'triangle', 0.20);
          });
          break;
        case 'radio':
          from(0.2, -0.4, -0.8, () => dispatch(event));
          break;
        case 'speak':
          atSeat(event.seat ?? -1, () => speak(event));
          break;
        case 'board':
        case 'hand':
          from(0.7, -0.2, 0.6, coin);
          break;
        case 'footstep':
        case 'alight':
          if (view.hush) break;
          atDoor(() => {
            air(view.snow ? 0.19 : 0.15, view.snow ? 0.15 : 0.12, view.snow ? 1900 : 380);
            tone(61, 35, 0.11, 0.085);
          });
          break;
        case 'window':
          if (impactAtStop !== view.stopIndex && view.phase !== 'strike') {
            impactAtStop = view.stopIndex;
            atDoor(() => {
              tone(172, 54, 0.19, 0.42, 'triangle');
              air(0.14, 0.26, 1620);
            });
          }
          break;
        case 'blink':
          if (view.hush) break;
          air(0.083, 0.13, 2500);
          tone(113, 49, 0.13, 0.10, 'triangle');
          break;
        case 'eject':
          from(0.5, 0, 0.8, () => {
            air(TUNING.ejectLength, 0.22, 620);
            tone(129, 34, 0.42, 0.19, 'triangle');
          });
          break;
        case 'pry':
          // Metal groans for as long as the leaf is being pulled.
          atDoor(() => {
            tone(92, 151, 2.1, 0.20, 'sawtooth');
            tone(311, 407, 1.7, 0.065, 'triangle', 0.18);
            air(1.9, 0.16, 740, 'bandpass', 0.05);
          });
          break;
        case 'slam':
          atDoor(() => {
            tone(148, 41, 0.24, 0.50, 'triangle');
            air(0.17, 0.34, 980);
          });
          break;
        case 'flash':
          tone(1480, 620, 0.06, 0.10, 'square');
          tone(118, 109, 1.5, 0.075, 'sawtooth', 0.03);
          break;
        case 'overtake':
          tone(71, 48, 0.9, 0.24, 'sawtooth');
          break;
        case 'lampOut':
          tone(1960, 210, 0.13, 0.16, 'square');
          air(0.22, 0.16, 3100);
          break;
        case 'lampOn':
          tone(420, 940, 0.06, 0.09, 'square');
          tone(121, 118, 0.5, 0.05, 'sawtooth', 0.04);
          break;
        case 'breath':
        case 'visitor':
          if (!view.hush) {
            // Right behind the driver's ear.
            from(-0.25, 0, 1, () => {
              air(0.83, 0.20, 650, 'bandpass', 0.34);
              air(0.54, 0.15, 1250, 'bandpass', 0.61);
            });
          }
          break;
        case 'bell':
          from(0.1, 0.5, 0.9, () => {
            for (const delay of [0, 0.27]) {
              tone(1865, 1850, 0.55, 0.15, 'sine', delay);
              tone(4120, 4060, 0.22, 0.05, 'sine', delay);
            }
          });
          break;
        case 'missed':
        case 'slipped':
          from(0, 0, 1, () => {
            tone(96, 39, 1.3, 0.22, 'triangle');
            air(0.9, 0.10, 520, 'bandpass', 0.1);
          });
          break;
        case 'ahead':
          onRoad(() => {
            tone(233, 220, 0.75, 0.12, 'sawtooth');
            tone(247, 233, 0.75, 0.12, 'sawtooth');
            air(0.5, 0.14, 900);
          });
          break;
        case 'stopFor':
          onRoad(() => {
            tone(1720, 860, 0.55, 0.07, 'sawtooth');
            air(0.6, 0.24, 2100);
          });
          break;
        case 'horn':
          onRoad(() => {
            for (const pitch of [392, 494]) tone(pitch, pitch * 0.985, 0.62, 0.15, 'sawtooth', 0, 0.46);
          });
          break;
        case 'passedBy':
          from(0.8, 0, 0.5, () => murmur(168, 9, 3, 0.15, 0.25));
          break;
        case 'stall':
          tone(82, 21, 1.25, 0.34, 'sawtooth');
          air(0.5, 0.12, 300, 'bandpass', 0.7);
          break;
        case 'crank':
          crank(5);
          break;
        case 'started':
          crank(3);
          tone(38, 92, 0.75, 0.34, 'sawtooth', 0.27);
          break;
        case 'knock':
          // It feels its way along the glass, from the far side to the door.
          from(event.near * 2 - 1, 0.1, -0.75 + event.near * 0.55, () => {
            for (const delay of [0, 0.21]) {
              tone(214, 118, 0.11, 0.17 + event.near * 0.17, 'triangle', delay);
              air(0.05, 0.09 + event.near * 0.07, 1500, 'bandpass', delay);
            }
          });
          break;
        case 'fare':
          from(0.5, -0.4, -0.4, () => {
            coin();
            if (event.old) air(0.5, 0.10, 340, 'bandpass', 0.16);
          });
          if (!event.old) atSeat(event.seat, () => murmur(168, 21, 5, 0.17, 0.3));
          break;
        case 'paid':
          from(0.5, -0.4, -0.4, () => {
            coin();
            tone(1568, 1560, 0.22, 0.07, 'sine', 0.14);
          });
          break;
        case 'walkout':
          from(0.4, 0, 0.6, () => murmur(118, 27, 4, 0.22, 0.05));
          break;
        case 'fooled':
        case 'withdrawn':
          from(0, -0.1, 0.9, () => {
            tone(88, 43, 0.9, event.type === 'fooled' ? 0.26 : 0.12, 'triangle');
            air(0.7, 0.10, 460, 'bandpass', 0.08);
          });
          break;
        case 'note':
          // A finger squeaks over wet glass, on this side of it or on the other.
          from(1, 0.1, event.lie ? -0.6 : 0.2, () => {
            for (let index = 0; index < 7; index++) {
              const pitch = 1050 + (index * 379) % 620;
              tone(pitch, pitch * (index % 2 ? 1.24 : 0.82), 0.15, event.lie ? 0.030 : 0.045, 'triangle', 0.08 + index * 0.2);
            }
            if (event.lie) air(1.4, 0.06, 380, 'bandpass', 0.2);
          });
          break;
        case 'ask':
          // A voice far too low for its size.
          onRoad(() => {
            air(0.6, 0.10, 520, 'bandpass');
            murmur(71, 13 + event.question * 6, 7, 0.36, 0.28, false, 1.5);
          });
          break;
        case 'answer':
          if (event.right) onRoad(() => {
            air(1.1, 0.16, 640, 'bandpass', 0.05);
            tone(98, 61, 0.7, 0.12, 'triangle');
          });
          break;
        case 'fork':
          for (let index = 0; index < 6; index++) tone(index % 2 ? 940 : 1180, 900, 0.03, 0.07, 'square', index * 0.36);
          break;
        case 'turn':
          air(0.8, 0.13, 760);
          break;
        case 'edge':
          onRoad(() => {
            tone(196, 58, 1.1, 0.24, 'sawtooth');
            tone(311, 173, 1, 0.09, 'triangle', 0.1);
            air(1.1, 0.26, 1700, 'bandpass', 0.05);
          });
          break;
        case 'crossed':
          for (let index = 0; index < 9; index++) tone(66, 41, 0.14, 0.16, 'triangle', index * 0.31);
          air(2.7, 0.07, 300, 'bandpass', 0, 1.8);
          break;
        case 'tail': {
          // The same engine as this one, coming up from behind.
          const length = TUNING.tailRise + 1.9;
          from(0, 0, 1, () => {
            tone(24, 41, length, 0.30, 'sawtooth', 0, length * 0.8);
            tone(48, 80, length, 0.09, 'sawtooth', 0.2, length * 0.7);
          });
          break;
        }
        case 'tailNear':
          from(0, 0, 0.6, () => {
            for (const pitch of [370, 466]) tone(pitch, pitch * 0.97, 0.5, 0.085, 'sawtooth', 0, 0.34);
          });
          break;
        case 'tailGone':
          from(0, 0, 1, () => tone(40, 19, 1.3, 0.20, 'sawtooth'));
          break;
        case 'ward':
          tone(2950, 1330, 0.20, 0.20, 'square');
          for (const [index, pitch] of [4300, 3650, 5100].entries()) tone(pitch, pitch * 0.7, 0.26, 0.09, 'sine', 0.05 + index * 0.06);
          air(0.35, 0.22, 4200, 'highpass', 0.02);
          tone(120, 45, 0.5, 0.26, 'triangle');
          break;
        case 'driver':
          from(0.2, -0.4, -0.8, () => {
            air(0.07, 0.15, 2100);
            tone(1240, 1235, 0.11, 0.075, 'sine', 0.3, 0.07);
          });
          break;
        case 'reveal': {
          // The catch must stay the loudest moment, and phone speakers drop the low hit.
          const length = TUNING.strikeLength;
          const hold = length * 0.62;
          impactAtStop = view.stopIndex;
          air(length, 0.62, 1500, 'bandpass', 0, hold);
          tone(131, 38, length, 0.40, 'sawtooth');
          if (view.ending === 'bridge') air(2.6, 0.34, 240, 'lowpass', 0.1, 0.9);
          for (const pitch of [523, 557, 829]) tone(pitch, pitch * 0.91, length, 0.13, 'sawtooth', 0, hold);
          break;
        }
      }
    },
    // Paper for a clue; for the last one, the line opens once more after a long silence.
    story(last) {
      if (!context || muted) return;
      if (!last) {
        air(0.16, 0.13, 3300, 'highpass');
        air(0.24, 0.10, 2500, 'highpass', 0.19);
        tone(58, 41, 2.6, 0.16, 'sine', 0.3);
        return;
      }
      tone(62, 34, 5.2, 0.30, 'sine', 0.2, 2.4);
      air(4.4, 0.05, 420, 'bandpass', 0.4, 2.6);
      air(0.07, 0.15, 2100, 'bandpass', 5.4);
      const end = murmur(132, 41, 9, 0.17, 5.5, true);
      tone(1240, 1235, 0.11, 0.075, 'sine', end + 0.04, 0.07);
    },
    dispose() {
      context?.close().catch(() => {});
    }
  };
}
