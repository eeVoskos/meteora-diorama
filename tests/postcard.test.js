import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postcard } from '../src/postcard.js';

test('every time and weather has its own picture, with every colour set', () => {
  const seen = new Set();
  for (const time of ['dawn', 'day', 'dusk', 'night']) for (const weather of ['sun', 'cloudy', 'rain', 'snow']) {
    const { background, svg } = postcard(time, weather, ['red', 'blue']);
    assert.equal(background, 'linear-gradient(red, blue)');
    assert.doesNotMatch(svg, /undefined|NaN/, `${time} ${weather}`);
    seen.add(svg);
  }
  assert.equal(seen.size, 16);
});
