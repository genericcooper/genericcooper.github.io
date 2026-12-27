// Every sound is made here in the browser. Off until the player turns it on.

import { prefs, setPref } from './store.js?v=d8a0d498';

let ctx = null;
let out = null;

export const soundOn = () => !!prefs().sound;

function wake() {
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    ctx = new Audio();
    out = ctx.createGain();
    out.gain.value = 0.5;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}

export function setSound(on) {
  setPref('sound', on);
  if (on && wake()) play('on');
}

function tone(freq, at, length, level, type = 'sine', slideTo = null) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + length);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(level, t + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

let hiss = null;
function click(at, length, level, freq) {
  if (!hiss) {
    hiss = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  src.buffer = hiss;
  band.type = 'bandpass';
  band.frequency.value = freq;
  band.Q.value = 1.1;
  amp.gain.setValueAtTime(level, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(band).connect(amp).connect(out);
  src.start(t);
  src.stop(t + length + 0.02);
}

const STEPS = [392, 440, 494, 587, 659, 784, 880, 988];

const sounds = {
  on: () => { tone(587, 0, 0.12, 0.16); tone(880, 0.08, 0.2, 0.16); },
  lift: () => click(0, 0.03, 0.18, 3200),
  // A cassette going into its slot.
  drop: () => { click(0, 0.045, 0.5, 1500); tone(170, 0, 0.09, 0.4, 'sine', 74); click(0.035, 0.03, 0.16, 2600); },
  back: () => click(0, 0.05, 0.3, 900),
  deal: (i) => click(0, 0.035, 0.3, 1300 + i * 150),
  lit: () => { tone(98, 0, 0.5, 0.14, 'triangle'); tone(784, 0.04, 0.3, 0.07); },
  match: (i) => { tone(STEPS[i % 8], 0, 0.22, 0.16, 'triangle'); tone(STEPS[i % 8] * 2, 0, 0.12, 0.05); },
  miss: () => { tone(196, 0, 0.16, 0.12, 'triangle', 165); click(0, 0.05, 0.2, 700); },
  tick: (i) => tone(i % 2 ? 523 : 392, 0, 0.07, 0.1, 'triangle'),
  rise: () => tone(110, 0, 1.2, 0.13, 'triangle', 440),
  done: () => [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.07, 0.5, 0.12, 'triangle')),
  copy: () => { click(0, 0.03, 0.3, 2400); tone(988, 0.02, 0.14, 0.1); },
};

export function play(name, arg) {
  if (!soundOn() || !wake()) return;
  try {
    sounds[name]?.(arg);
  } catch {
    /* audio is a nicety; never let it stop the game */
  }
}

// A light tap in the hand on phones that support it, tied to the sound switch.
export function buzz(ms = 8) {
  if (soundOn()) navigator.vibrate?.(ms);
}
