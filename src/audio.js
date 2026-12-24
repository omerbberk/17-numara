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
    dispose() {
      context?.close().catch(() => {});
    }
  };
}
