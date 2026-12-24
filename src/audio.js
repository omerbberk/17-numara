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

  function envelope(source, tone, gain, length, delay = 0, hold = 0) {
    const startTime = context.currentTime + delay;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, startTime);
    volume.gain.exponentialRampToValueAtTime(gain, startTime + 0.012);
    if (hold) volume.gain.setValueAtTime(gain, startTime + hold);
    volume.gain.exponentialRampToValueAtTime(0.0001, startTime + length);
    source.connect(tone).connect(volume).connect(master);
    effects.add(source);
    source.onended = () => {
      source.disconnect();
      tone.disconnect();
      volume.disconnect();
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
      nextBeat = 0;
      impactAtStop = -1;
    },
    update(view, active) {
      if (!context || context.state !== 'running') return;
      const driving = view.phase === 'road' && !view.braking;
      const outside = view.phase !== 'strike' && view.phase !== 'result';
      const now = context.currentTime;
      const silent = view.hush || view.calm;
      const breathing = view.omen === 'breath';
      motor.frequency.setTargetAtTime((driving ? 37 + Math.sin(view.time * 1.3) * 2 : 29) - view.danger * 8, now, 0.15);
      motorFilter.frequency.setTargetAtTime(119 - view.danger * 50, now, 0.16);
      engine.gain.setTargetAtTime(active && outside ? silent ? 0.012 : driving ? 0.105 : 0.063 : 0, now, 0.13);
      roadNoise.gain.setTargetAtTime(active && outside ? silent ? 0.004 : 0.028 + view.door * 0.038 : 0, now, 0.16);
      radio.gain.setTargetAtTime(active && outside && !silent && !view.dark && !view.lampOut && !breathing ? 0.024 : 0, now, 0.08);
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
          air(event.type === 'opening' ? TUNING.opening : TUNING.closing, 0.20, 1450);
          tone(87, 45, 0.16, 0.1, 'triangle', 0.20);
          break;
        case 'radio':
          dispatch(event);
          break;
        case 'speak':
          speak(event);
          break;
        case 'board':
        case 'hand':
          coin();
          break;
        case 'footstep':
        case 'alight':
          if (view.hush) break;
          air(0.15, 0.096, 380);
          tone(61, 35, 0.11, 0.068);
          break;
        case 'window':
          if (impactAtStop !== view.stopIndex && view.phase !== 'strike') {
            impactAtStop = view.stopIndex;
            tone(172, 54, 0.19, 0.36, 'triangle');
            air(0.14, 0.22, 1620);
          }
          break;
        case 'blink':
          if (view.hush) break;
          air(0.083, 0.13, 2500);
          tone(113, 49, 0.13, 0.10, 'triangle');
          break;
        case 'eject':
          air(TUNING.ejectLength, 0.19, 620);
          tone(129, 34, 0.42, 0.16, 'triangle');
          break;
        case 'pry':
          // Metal groans for as long as the leaf is being pulled.
          tone(92, 151, 2.1, 0.17, 'sawtooth');
          tone(311, 407, 1.7, 0.055, 'triangle', 0.18);
          air(1.9, 0.13, 740, 'bandpass', 0.05);
          break;
        case 'slam':
          tone(148, 41, 0.24, 0.44, 'triangle');
          air(0.17, 0.30, 980);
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
            air(0.83, 0.16, 650, 'bandpass', 0.34);
            air(0.54, 0.12, 1250, 'bandpass', 0.61);
          }
          break;
        case 'reveal': {
          // The catch must stay the loudest moment, and phone speakers drop the low hit.
          const length = TUNING.strikeLength;
          const hold = length * 0.62;
          impactAtStop = view.stopIndex;
          air(length, 0.62, 1500, 'bandpass', 0, hold);
          tone(131, 38, length, 0.40, 'sawtooth');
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
