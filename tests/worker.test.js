import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { conditions, iconAt } from '../worker/index.js';

test('every icon the forecast uses becomes one of the four kinds of weather', () => {
  const cases = {
    sun: ['clear-day', 'clear-night', 'partly-cloudy-day', 'partly-cloudy-night', 'haze-day', 'dust-wind', 'wind'],
    cloudy: ['overcast', 'overcast-day', 'extreme-night', 'cloudy', 'fog'],
    rain: ['rain', 'drizzle', 'overcast-rain', 'partly-cloudy-day-drizzle', 'thunderstorms-light-rain', 'extreme-day-rain'],
    snow: ['snow', 'sleet', 'overcast-light-snow', 'partly-cloudy-night-snow', 'extreme-day-sleet'],
  };
  for (const [want, icons] of Object.entries(cases)) for (const i of icons) assert.equal(conditions(i), want, i);
  assert.equal(conditions('not-available'), null);
  assert.equal(conditions(undefined), null);
});

const days = [
  { date: '2026-12-23', hourly: [{ timestamp: '2026-12-23T22:00:00+02:00', icon: 'overcast' }, { timestamp: '2026-12-23T23:00:00+02:00', icon: 'rain' }] },
  { date: '2026-12-24', hourly: [{ timestamp: '2026-12-24T00:00:00+02:00', icon: 'snow' }] },
];

test('the hour under way is picked, across midnight and time zones', () => {
  assert.equal(iconAt(days, Date.parse('2026-12-23T21:59:00Z')), 'rain');
  assert.equal(iconAt(days, Date.parse('2026-12-23T22:00:00Z')), 'snow');
  assert.equal(iconAt(days, Date.parse('2026-12-23T23:00:00Z')), undefined); // past the end: no guess
});

test('the route hides the key, reuses the stored forecast and reports failures', async (t) => {
  const store = new Map(), calls = [], waits = [];
  const real = { fetch: globalThis.fetch, caches: globalThis.caches };
  t.after(() => { globalThis.fetch = real.fetch; Object.defineProperty(globalThis, 'caches', { value: real.caches, configurable: true, writable: true }); });
  Object.defineProperty(globalThis, 'caches', { configurable: true, writable: true, value: { default: {
    match: async (k) => store.get(k)?.clone(), put: async (k, r) => { store.set(k, r); } } } });
  const hour = new Date(Math.floor(Date.now() / 36e5) * 36e5).toISOString();
  let status = 500;
  globalThis.fetch = async (url, init) => { calls.push([String(url), init]); return Response.json([{ hourly: [{ timestamp: hour, icon: 'overcast-snow' }] }], { status }); };
  const get = (path, env = { WEATHERXM_API_KEY: 'k' }) => worker.fetch(new Request('https://x.test' + path), env, { waitUntil: (p) => waits.push(p) });

  assert.equal((await get('/nothing')).status, 404);
  assert.equal((await get('/api/weather', {})).status, 503); // no key set
  assert.equal(calls.length, 0);
  assert.equal((await get('/api/weather')).status, 502);
  assert.equal(store.size, 0); // a failure is never stored

  status = 200;
  const res = await get('/api/weather?x=1');
  assert.deepEqual(await res.json(), { weather: 'snow' });
  await Promise.all(waits);
  assert.equal((await get('/api/weather?x=2')).status, 200);
  assert.equal(calls.length, 2); // the second good answer came from the store
  assert.equal(calls[1][1].headers['X-API-KEY'], 'k');
  assert.match(calls[1][0], /\/cells\/871ed3b11ffffff\/forecast\/wxmv1\?from=\d{4}-\d\d-\d\d&to=\d{4}-\d\d-\d\d&include=hourly$/);
});
