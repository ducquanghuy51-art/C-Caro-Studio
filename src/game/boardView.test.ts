import test from 'node:test';
import assert from 'node:assert/strict';
import { screenToWorld, worldToScreen, zoomAt, panBy, hitCell } from './boardView';
const size = { width: 800, height: 600 }, view = { x: -2, y: 4, cell: 40 };
test('board coordinate mapping and hit testing', () => {
  const p = worldToScreen({ x: 3, y: -1 }, view, size);
  assert.deepEqual(hitCell(p, view, size), { x: 3, y: -1 });
  assert.deepEqual(screenToWorld(p, view, size), { x: 3, y: -1 });
});
test('pinch preserves the world anchor and pan follows fingers', () => {
  const from = { x: 230, y: 170 }, to = { x: 270, y: 190 };
  const next = zoomAt(view, size, from, to, 70);
  const a = screenToWorld(from, view, size), b = screenToWorld(to, next, size);
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9);
  assert.deepEqual(panBy(view, 40, -40), { x: -3, y: 5, cell: 40 });
  assert.equal(zoomAt(view, size, from, to, 999).cell, 88);
});
