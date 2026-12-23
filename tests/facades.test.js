import test from 'node:test';
import assert from 'node:assert/strict';
import { planFronts, DOOR, SHOP, BALCONY } from '../src/rules.js';

const flat = { at: () => 0 };
const wall = (o) => ({ x: 0, y: 0, nx: 0, ny: -1, len: 10, clear: true, street: true, ...o });
const house = (id, s = 12) => ({ id, p: [0, 0, s, 0, s, s, 0, s] });
const plan = (b, top, walls, zone = 'centre') => [...planFronts(b, zone, top, walls, flat).values()].map((f) => f.kind);
const ids = Array.from({ length: 200 }, (_, i) => 1000 + i);

test('every house has a way in on its first wall, and nothing on a wall that is not clear', () => {
  for (const id of ids) {
    const [front, side] = plan(house(id), 12, [wall(), wall({ clear: false, street: false })]);
    assert.ok(front & (DOOR | SHOP));
    assert.equal(side, 0);
  }
});
test('a low house gets no balcony, a tall one in the centre usually does', () => {
  assert.ok(ids.every((id) => !(plan(house(id), 4, [wall()])[0] & BALCONY)));
  assert.ok(ids.filter((id) => plan(house(id), 12, [wall()])[0] & BALCONY).length > 150);
});
test('sheds stay blank; warehouses and big low halls get a door only', () => {
  for (const id of ids) {
    assert.deepEqual(plan(house(id, 5), 3, [wall()]), []);
    assert.deepEqual(plan({ ...house(id), t: 'warehouse' }, 12, [wall()]), [DOOR]);
    assert.deepEqual(plan(house(id, 30), 6, [wall()]), [DOOR]);
  }
});
test('the same front on every load', () => assert.deepEqual(plan(house(5), 12, [wall()]), plan(house(5), 12, [wall()])));
