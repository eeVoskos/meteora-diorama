// Sound: a quiet piece of music on a loop and, under it, a whisper of nature that follows the time of day and the weather.
// Nothing is fetched or worked out until the sound is first switched on.
import { mulberry32 } from './geom.js';

const MUSIC = new URL('./ambient.mp3', import.meta.url);
const OVERLAP = 3.5; // s the music's end and start play together
const FADE_IN = 0.6, FADE_OUT = 0.35, CROSSFADE = 1.5; // s: sound on, sound off, one sky to the next
const VOLUME = 1.8; // the music is recorded quietly; this leaves its loudest note well below the limit
const RATE = 16000; // samples a second in the nature layers: a third of the work, and no hiss above 8 kHz

// How loud each layer of nature is, and `cutoff`, Hz, above which the wind is muffled.
const CALM = { wind: 0, cutoff: 400, rain: 0, crickets: 0, chimes: 0 };
const TIMES = {
  dawn: { wind: 0.044, cutoff: 600, chimes: 0.02 },
  day: { wind: 0.05, cutoff: 700, chimes: 0.015 },
  dusk: { wind: 0.044, cutoff: 550 },
  night: { wind: 0.025, cutoff: 380, crickets: 0.0045 },
};
export function mixFor(time, weather) {
  const clear = { ...CALM, ...TIMES[time] };
  if (weather === 'cloudy') return { ...clear, wind: clear.wind * 1.3, chimes: clear.chimes / 2 };
  if (weather === 'rain') return { ...CALM, wind: 0.02, cutoff: 300, rain: 0.018 }; // the crickets take shelter
  if (weather === 'snow') return { ...CALM, wind: 0.045, cutoff: 220 };
  return clear;
}

// Lays the start over the last n samples at equal power, so jumping from the end back to sample n cannot be heard. Changes `data`.
export function blendEnd(data, n) {
  const from = data.length - n;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI / 2;
    data[from + i] = data[from + i] * Math.cos(a) + data[i] * Math.sin(a);
  }
}

// `source` with only what lies between two pitches, Hz. It ends where it starts: the second lap of the filter begins as the first one ended.
function band(source, low, high) {
  const n = source.length, out = new Float32Array(n);
  const [cut, k] = [low, high].map((hz) => 1 - Math.exp(-2 * Math.PI * hz / RATE));
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < 2 * n; i++) {
    a += k * (source[i % n] - a);
    b += k * (a - b);
    c += cut * (b - c);
    out[i % n] = b - c;
  }
  return toPeak(out);
}
const noise = (seconds, random) => Float32Array.from({ length: seconds * RATE }, () => random() * 2 - 1);

// Adds a struck tone that dies away; one that runs past the end goes on at the start.
function ping(out, at, seconds, hz, gain) {
  const from = Math.floor(at * RATE), n = Math.floor(seconds * RATE), attack = Math.min(0.02 * RATE, n / 4);
  for (let i = 0; i < n; i++) out[(from + i) % out.length] += gain * Math.min(1, i / attack) * (1 - i / n) ** 4 * Math.sin(2 * Math.PI * hz * i / RATE);
}

function toPeak(data) {
  const top = data.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return data.map((v) => v / top);
}

// The layers as loops, all peaking at 1. Their lengths differ, so together they do not repeat for a long time.
export const LAYERS = {
  wind() {
    const air = band(noise(13, mulberry32(1)), 160, 800), turn = 2 * Math.PI / air.length;
    return toPeak(air.map((v, i) => v * (1 + 0.2 * Math.sin(2 * turn * i) + 0.12 * Math.sin(5 * turn * i)))); // gusts
  },
  rain() {
    const random = mulberry32(2), hush = band(noise(8, random), 200, 700);
    const drops = band(hush.map(() => (random() < 0.12 ? random() ** 4 * (random() < 0.5 ? 1 : -1) : 0)), 250, 850); // thousands a second, most of them too faint to tell apart
    return toPeak(drops.map((v, i) => v + 0.4 * hush[i]));
  },
  crickets() { // a few of them far off, never quite together, blurred by many echoes so that no single chirp beeps
    const random = mulberry32(3), out = new Float32Array(9 * RATE);
    for (let k = 0; k < 6; k++) {
      const hz = 2300 + 600 * random(), every = 1 + 0.6 * random(), near = 0.3 + 0.7 * random();
      for (let t = random(); t < 9; t += every * (0.9 + 0.2 * random())) {
        const echoes = Array.from({ length: 9 }, () => 0.45 * random() ** 1.5);
        for (let p = 0; p < 4; p++) for (const late of echoes) ping(out, t + 0.045 * p + late, 0.05, hz * (0.98 + 0.04 * random()), near * Math.exp(-6 * late) * random());
      }
    }
    return band(out, 500, 1500);
  },
  chimes() { // far off, on D, G, C and A, which fit the music all through
    const random = mulberry32(4), out = new Float32Array(31 * RATE);
    [587.3, 392, 523.3, 440, 784].forEach((hz, i) => {
      const at = 1.5 + 6.2 * i + 2 * random();
      for (const [ratio, gain] of [[1, 1], [2, 0.35], [3.01, 0.12]]) ping(out, at, 4 / ratio, hz * ratio, gain);
    });
    return toPeak(out);
  },
};

const glide = (param, to, at, seconds) => param.setTargetAtTime(to, at, seconds / 3); // nearly there after `seconds`, from wherever it is now

// Plays into `out`, on a live context or an offline one.
export function createMix(ctx, out) {
  const add = (buffer, loopStart = 0) => {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = loopStart;
    source.loopEnd = buffer.duration;
    gain.gain.value = 0;
    source.connect(gain);
    gain.connect(out);
    source.start(0, loopStart); // the first lap begins where the others do
    return { source, gain };
  };
  const layers = {};
  for (const [key, make] of Object.entries(LAYERS)) {
    const data = make(), half = data.length >> 1, buffer = ctx.createBuffer(2, data.length, RATE);
    const right = key === 'wind' || key === 'rain' ? Float32Array.from(data, (_, i) => data[(i + half) % data.length]) : data; // noise all around
    buffer.copyToChannel(data, 0);
    buffer.copyToChannel(right, 1);
    layers[key] = add(buffer);
  }
  const muffle = ctx.createBiquadFilter();
  muffle.type = 'lowpass';
  muffle.frequency.value = CALM.cutoff;
  layers.wind.gain.disconnect();
  layers.wind.gain.connect(muffle);
  muffle.connect(out);
  return {
    setSky(time, weather) {
      const { cutoff, ...gains } = mixFor(time, weather);
      glide(muffle.frequency, cutoff, ctx.currentTime, CROSSFADE);
      for (const [key, to] of Object.entries(gains)) glide(layers[key].gain.gain, to, ctx.currentTime, CROSSFADE);
    },
    playMusic(buffer) {
      const n = Math.round(OVERLAP * buffer.sampleRate);
      for (let c = 0; c < buffer.numberOfChannels; c++) blendEnd(buffer.getChannelData(c), n);
      glide(add(buffer, n / buffer.sampleRate).gain.gain, 1, ctx.currentTime, FADE_IN);
    },
  };
}

export async function loadMusic(ctx) {
  const res = await fetch(MUSIC);
  if (!res.ok) throw new Error(`The music answered ${res.status}`);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

// Starts silent. toggle(on) must be called from a click, or the browser refuses to play.
export function createSound() {
  let on = false, sky = ['day', 'sun'], ctx, master, mix, music, stop;
  function apply() {
    const play = on && !document.hidden;
    if (!ctx && !play) return;
    clearTimeout(stop);
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      mix = createMix(ctx, master);
      mix.setSky(...sky);
    }
    if (play) {
      ctx.resume().catch(() => {}); // refused after a phone call, say: the next click tries again
      music ??= loadMusic(ctx).then(mix.playMusic).catch((e) => { console.warn(e); music = null; }); // nature plays on; the next click tries again
    } else stop = setTimeout(() => ctx.suspend(), FADE_OUT * 2000);
    glide(master.gain, play ? VOLUME : 0, ctx.currentTime, play ? FADE_IN : FADE_OUT);
  }
  document.addEventListener('visibilitychange', apply);
  return {
    toggle(to) { on = to; apply(); },
    setSky(time, weather) { sky = [time, weather]; mix?.setSky(time, weather); },
  };
}
