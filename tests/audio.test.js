import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blendEnd, createSound, LAYERS, mixFor } from '../src/audio.js';

test('each time and weather has its own nature', () => {
  for (const time of ['dawn', 'day', 'dusk', 'night']) for (const weather of ['sun', 'cloudy', 'rain', 'snow']) {
    const m = mixFor(time, weather), at = `${time} ${weather}`;
    assert.deepEqual(Object.keys(m).sort(), ['chimes', 'crickets', 'cutoff', 'rain', 'wind'], at);
    assert.ok(m.wind > 0 && Object.values(m).every(Number.isFinite), at);
    const dry = weather === 'sun' || weather === 'cloudy';
    assert.equal(m.rain > 0, weather === 'rain', at);
    assert.equal(m.crickets > 0, dry && time === 'night', at);
    assert.equal(m.chimes > 0, dry && (time === 'dawn' || time === 'day'), at);
  }
  assert.ok(mixFor('day', 'snow').cutoff < mixFor('night', 'sun').cutoff); // snow muffles most
});

test('the music goes round without a step or a dip', () => {
  const n = 1000, wave = Float32Array.from({ length: 10 * n }, (_, i) => Math.sin(i / 20)), data = wave.slice();
  blendEnd(data, n);
  assert.deepEqual(data.slice(0, -n), wave.slice(0, -n)); // only the end changes
  assert.ok(Math.abs(data[9 * n] - wave[9 * n]) < 1e-6);  // it starts as the old end
  assert.ok(Math.abs(data.at(-1) - wave[n - 1]) < 0.01);  // and ends where sample n goes on
  const ones = new Float32Array(10).fill(1);
  blendEnd(ones, 4);
  assert.ok(Math.min(...ones) >= 1); // equal power: never quieter than either
});

test('nature layers are the same on every load, peak at 1 and join up at the ends', () => {
  for (const [key, make] of Object.entries(LAYERS)) {
    const d = make();
    let step = 0, top = 0;
    for (let i = 0; i < d.length; i++) { top = Math.max(top, Math.abs(d[i])); if (i) step = Math.max(step, Math.abs(d[i] - d[i - 1])); }
    assert.ok(Math.abs(top - 1) < 1e-6, key);
    assert.ok(Math.abs(d[0] - d.at(-1)) <= step, key);
    assert.deepEqual(make(), d, key);
  }
});

test('the sound loads on the first click, stops when off or hidden, and comes back', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const calls = [], gains = [], starts = [];
  const param = () => ({ value: 0, setTargetAtTime(to) { this.value = to; } });
  const node = () => ({ connect() {}, disconnect() {}, start(_, from) { starts.push(from); }, frequency: param() });
  class AudioContext {
    currentTime = 0;
    createGain() { const g = { ...node(), gain: param() }; gains.push(g.gain); return g; }
    createBufferSource = node;
    createBiquadFilter = node;
    createBuffer() { return { duration: 1, copyToChannel() {} }; }
    decodeAudioData() { return { duration: 74, sampleRate: 100, numberOfChannels: 1, getChannelData: () => new Float32Array(7400) }; }
    async resume() { calls.push('resume'); }
    suspend() { calls.push('suspend'); }
  }
  let visible, ok = false;
  const document = { hidden: false, addEventListener: (_, f) => { visible = f; } };
  t.mock.method(console, 'warn', () => {});
  const fetch = async () => { calls.push('fetch'); return { ok, status: 404, arrayBuffer: async () => null }; };
  Object.assign(globalThis, { AudioContext, document, fetch });
  const settle = () => new Promise(setImmediate), take = () => calls.splice(0);
  const hide = (h) => { document.hidden = h; visible(); };

  const sound = createSound();
  sound.setSky('night', 'sun');
  hide(true); hide(false);
  assert.deepEqual([calls.length, gains.length], [0, 0]); // nothing before the click

  sound.toggle(true);
  await settle();
  assert.deepEqual(take(), ['resume', 'fetch']);
  const [master, wind, , crickets] = gains;
  assert.ok(master.value > 0);
  assert.deepEqual([wind.value, crickets.value], [mixFor('night', 'sun').wind, mixFor('night', 'sun').crickets]);
  sound.setSky('night', 'snow');
  assert.equal(crickets.value, 0);

  sound.toggle(false);
  assert.equal(master.value, 0);
  assert.deepEqual(take(), []); // it fades first
  t.mock.timers.tick(800);
  assert.deepEqual(take(), ['suspend']);
  hide(true); hide(false);
  t.mock.timers.tick(800);
  assert.ok(!take().includes('resume')); // coming back to the tab does not switch it on

  ok = true;
  sound.toggle(true); // the music failed the first time: asked for again, and then never more
  await settle();
  assert.deepEqual(take(), ['resume', 'fetch']);
  assert.deepEqual(starts, [0, 0, 0, 0, 3.5]); // the music begins after the part its end is blended with
  hide(true);
  t.mock.timers.tick(800);
  hide(false);
  await settle();
  assert.deepEqual(take(), ['suspend', 'resume']);
  assert.ok(master.value > 0);
});
