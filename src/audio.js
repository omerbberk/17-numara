import { TUNING } from './sim.js';

export function createAudio(muted) {
  let context;
  let master;
  let engine;
  let roadNoise;
  let radio;
  let noise;
  let motor;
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
      motor.connect(filter('lowpass', 117)).connect(engine).connect(master);
      motor.start();
      roadNoise = loop(2800, 0, 'highpass');
      radio = loop(1720, 0, 'bandpass');
    }
    if (!document.hidden && context.state !== 'running') context.resume().catch(() => {});
  }

  function envelope(source, tone, gain, length, delay = 0) {
    const startTime = context.currentTime + delay;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, startTime);
    volume.gain.exponentialRampToValueAtTime(gain, startTime + 0.012);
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

  function air(length, gain, frequency, type = 'bandpass', delay = 0) {
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    envelope(source, filter(type, frequency, 1.3), gain, length, delay);
  }

  function tone(from, to, length, gain, wave = 'sine', delay = 0) {
    const source = context.createOscillator();
    source.type = wave;
    const now = context.currentTime + delay;
    source.frequency.setValueAtTime(from, now);
    source.frequency.exponentialRampToValueAtTime(to, now + length);
    envelope(source, filter('lowpass', from * 4), gain, length, delay);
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
    },
    update(view, active) {
      if (!context || context.state !== 'running') return;
      const driving = view.phase === 'road' && !view.braking;
      const outside = view.phase !== 'strike' && view.phase !== 'result';
      const now = context.currentTime;
      motor.frequency.setTargetAtTime(driving ? 41 + Math.sin(view.time * 1.3) * 3 : 29, now, 0.15);
      engine.gain.setTargetAtTime(active && outside ? view.calm ? 0.014 : driving ? 0.115 : 0.064 : 0, now, 0.13);
      roadNoise.gain.setTargetAtTime(active && outside ? view.calm ? 0.009 : 0.033 + view.door * 0.049 : 0, now, 0.16);
      radio.gain.setTargetAtTime(active && outside && !view.calm && !view.dark ? 0.028 : 0, now, 0.08);
    },
    event(event) {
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
          air(0.15, 0.12, 380);
          tone(61, 35, 0.11, 0.08);
          break;
        case 'window':
          tone(172, 54, 0.19, 0.36, 'triangle');
          air(0.14, 0.22, 1620);
          tone(203, 51, 0.16, 0.16, 'triangle', 0.14);
          break;
        case 'blink':
          air(0.083, 0.22, 2500);
          tone(113, 49, 0.13, 0.19, 'triangle');
          break;
        case 'eject':
          air(TUNING.ejectLength, 0.19, 620);
          tone(129, 34, 0.42, 0.16, 'triangle');
          break;
        case 'caught':
          air(TUNING.strikeLength, 0.43, 740);
          tone(125, 35, 0.65, 0.26, 'sawtooth');
          break;
      }
    },
    dispose() {
      context?.close().catch(() => {});
    }
  };
}
