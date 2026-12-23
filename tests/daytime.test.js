import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunAt, timeOfDay } from '../src/daytime.js';

const at = (s) => timeOfDay(Date.parse(s));

test('the sun stands where it should at noon on the solstices', () => {
  const top = (day) => Math.max(...Array.from({ length: 1440 }, (_, m) => sunAt(Date.parse(`${day}T00:00:00Z`) + m * 6e4).height));
  assert.ok(Math.abs(top('2026-06-21') - (90 - 39.7 + 23.44)) < 0.05);
  assert.ok(Math.abs(top('2026-12-21') - (90 - 39.7 - 23.44)) < 0.05);
});

test('the day in Kalampaka goes night, dawn, day, dusk, night in winter and in summer', () => {
  for (const [day, zone] of [['2026-12-23', '+02:00'], ['2026-06-21', '+03:00']]) {
    const seen = [];
    for (let m = 0; m < 1440; m += 5) { const t = timeOfDay(Date.parse(`${day}T00:00:00${zone}`) + m * 6e4); if (t !== seen.at(-1)) seen.push(t); }
    assert.deepEqual(seen, ['night', 'dawn', 'day', 'dusk', 'night'], day);
  }
  assert.equal(at('2026-12-23T07:45:00+02:00'), 'dawn'); // sunrise is about 7:45
  assert.equal(at('2026-12-23T17:10:00+02:00'), 'dusk'); // sunset is about 17:10
  assert.equal(at('2026-06-21T20:30:00+03:00'), 'dusk');
  assert.equal(at('2026-12-23T20:00:00+02:00'), 'night');
});
