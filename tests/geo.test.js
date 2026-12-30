import test from 'node:test'; import assert from 'node:assert/strict';
import { boxSegmentDistance, boxesOverlap, forward, headingOf, inPolygon, RoadIndex } from '../src/geo.js';
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);
test('heading 0 is north and grows clockwise', () => { near(forward(0)[1], -1); near(forward(Math.PI / 2)[0], 1); near(headingOf(1, 0), Math.PI / 2); });
test('box to segment distance', () => {
  const b = { x: 0, z: 0, h: 0, w: 4, d: 10 };
  near(boxSegmentDistance(b, 5, -20, 5, 20), 3); near(boxSegmentDistance(b, -9, 0, 9, 0), 0);
  near(boxSegmentDistance({ ...b, h: Math.PI / 2 }, 8, -20, 8, 20), 3);
});
test('rotated boxes', () => {
  const a = { x: 0, z: 0, h: 0, w: 4, d: 4 };
  assert.ok(boxesOverlap(a, { ...a, x: 3.9 })); assert.ok(!boxesOverlap(a, { ...a, x: 4.1 }));
  assert.ok(!boxesOverlap(a, { x: 4, z: 4, h: Math.PI / 4, w: 4, d: 4 }));
});
test('point in polygon', () => { const p = [[0, 0], [4, 0], [4, 4], [0, 4]]; assert.ok(inPolygon(2, 2, p)); assert.ok(!inPolygon(5, 2, p)); });
test('nearest road measures from the road edge', () => {
  const idx = new RoadIndex([{ w: 8, p: [[0, 0], [100, 0]] }, { w: 2, p: [[0, 12], [100, 12]] }]);
  assert.equal(idx.nearest(50, 7).road.w, 8); near(idx.nearest(50, 7).edge, 3);
});
